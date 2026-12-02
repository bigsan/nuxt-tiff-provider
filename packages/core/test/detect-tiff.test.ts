import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isTiff } from '../src/detect-tiff'

const bytes = (...b: number[]) => new Uint8Array(b)

/** A little-endian TIFF header whose IFD0 sits at offset 8 and holds `tags`. */
function tiffWithTags(...tags: number[]): Uint8Array {
  const out = new Uint8Array(8 + 2 + tags.length * 12)
  const view = new DataView(out.buffer)
  out.set([0x49, 0x49, 0x2a, 0x00])
  view.setUint32(4, 8, true)
  view.setUint16(8, tags.length, true)
  tags.forEach((tag, i) => view.setUint16(10 + i * 12, tag, true))
  return out
}

describe('isTiff', () => {
  it('accepts the TIFF fixtures', () => {
    const dir = join(__dirname, 'fixtures')
    const files = readdirSync(dir).filter((f) => f.endsWith('.tif'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) expect(isTiff(readFileSync(join(dir, f))), f).toBe(true)
  })

  it.each([
    ['little-endian', bytes(0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0, 0, 0)],
    ['big-endian', bytes(0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0, 0)],
    ['little-endian BigTIFF', bytes(0x49, 0x49, 0x2b, 0x00, 8, 0, 0, 0)],
    ['big-endian BigTIFF', bytes(0x4d, 0x4d, 0x00, 0x2b, 0, 8, 0, 0)],
  ])('accepts a %s header', (_name, b) => {
    expect(isTiff(b)).toBe(true)
    expect(isTiff(b.buffer)).toBe(true)
  })

  it.each([
    ['PNG', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)],
    ['JPEG', bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10)],
    ['PDF', new TextEncoder().encode('%PDF-1.7\n')],
    ['empty', bytes()],
    ['one byte', bytes(0x49)],
    ['II with no version', bytes(0x49, 0x49)],
    ['an unknown version', bytes(0x49, 0x49, 0x2c, 0x00, 8, 0, 0, 0, 0, 0)],
    ['an IFD offset past the end', bytes(0x49, 0x49, 0x2a, 0x00, 0xff, 0, 0, 0, 0, 0)],
    ['an IFD cut short', bytes(0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0, 2, 0, 0, 0)],
  ])('rejects %s', (_name, b) => {
    expect(isTiff(b)).toBe(false)
  })

  // file-type reports these as their own types, but they are TIFFs to the
  // decoder: tag 50341 (read as ARW) is PrintIM, common in plain TIFFs.
  it.each([
    ['DNG (tag 50706)', tiffWithTags(256, 50_706)],
    ['PrintIM, which file-type reads as ARW (tag 50341)', tiffWithTags(256, 50_341)],
  ])('accepts a TIFF with %s', (_name, b) => {
    expect(isTiff(b)).toBe(true)
  })

  it('accepts CR2 and NEF headers', () => {
    const cr2 = bytes(0x49, 0x49, 0x2a, 0x00, 16, 0, 0, 0, 0x43, 0x52, 2, 0, 0, 0, 0, 0, 0, 0)
    const nef = bytes(0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0x00, 0x1c, 0x00, 0xfe, 0, 0)
    expect(isTiff(cr2)).toBe(true)
    expect(isTiff(nef)).toBe(true)
  })

  it('reads a subarray from its own offset', () => {
    const tiff = tiffWithTags(256)
    const padded = new Uint8Array(tiff.length + 4)
    padded.set(tiff, 4)
    expect(isTiff(padded.subarray(4))).toBe(true)
  })
})

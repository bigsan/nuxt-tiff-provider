/*
 * The TIFF detection below is ported from file-type (MIT License,
 * Copyright (c) Sindre Sorhus <sindresorhus@gmail.com> (https://sindresorhus.com)):
 * https://github.com/sindresorhus/file-type/blob/9b7912ae4753442312d36aff810abc8c151388dd/source/index.js
 *
 * - `detectTiff`: the "TIFF, little-endian type" and "TIFF, big-endian type"
 *   checks in `FileTypeParser.detectConfident` (L882-L896).
 * - `readTiffHeader`, `readTiffIFD`, `readTiffTag`: the methods of the same name
 *   (L1801-L1913), and `maximumTiffTagCount` (L33).
 *
 * file-type reads through a strtok3 tokenizer. Here the whole body is already in
 * memory, so reads index the bytes directly. The results match file-type's
 * `fileTypeFromBuffer` for a body of known size: a read past the end (its
 * `EndOfStreamError`) or an IFD offset past the end (its `ParserHardLimitError`)
 * means no match.
 */

/** file-type: `maximumTiffTagCount`. */
const MAXIMUM_TIFF_TAG_COUNT = 512

/** The `ext` file-type reports for a body with a TIFF header. */
type TiffExt = 'tif' | 'cr2' | 'nef' | 'arw' | 'dng'

/** file-type: `readTiffTag` and `readTiffIFD`. */
function readTiffIfd(bytes: Uint8Array, view: DataView, offset: number, littleEndian: boolean): TiffExt | undefined {
  if (offset + 2 > bytes.length) return undefined
  const numberOfTags = view.getUint16(offset, littleEndian)
  if (numberOfTags > MAXIMUM_TIFF_TAG_COUNT) return 'tif'

  // Each IFD entry is 12 bytes; only its first 2 (the tag id) are read.
  let position = offset + 2
  for (let n = 0; n < numberOfTags; ++n) {
    if (position + 2 > bytes.length) return undefined
    const tagId = view.getUint16(position, littleEndian)
    position += 12
    if (tagId === 50_341) return 'arw'
    if (tagId === 50_706) return 'dng'
  }
  return 'tif'
}

/** file-type: `readTiffHeader`. */
function readTiffHeader(bytes: Uint8Array, littleEndian: boolean): TiffExt | undefined {
  // file-type peeks the first 32 bytes into a zero-filled buffer, so header
  // fields past the end of a short body read as 0.
  const head = new Uint8Array(32)
  head.set(bytes.subarray(0, 32))
  const headView = new DataView(head.buffer)
  const version = headView.getUint16(2, littleEndian)
  const ifdOffset = headView.getUint32(4, littleEndian)

  if (version === 42) {
    if (ifdOffset >= 6) {
      if (head[8] === 0x43 && head[9] === 0x52) return 'cr2' // 'CR' at offset 8

      if (ifdOffset >= 8) {
        const someId1 = headView.getUint16(8, littleEndian)
        const someId2 = headView.getUint16(10, littleEndian)
        if ((someId1 === 0x1c && someId2 === 0xfe) || (someId1 === 0x1f && someId2 === 0x0b)) return 'nef'
      }
    }

    if (ifdOffset > bytes.length) return undefined
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    return readTiffIfd(bytes, view, ifdOffset, littleEndian)
  }

  if (version === 43) return 'tif' // BigTIFF
  return undefined
}

/** file-type: the TIFF checks in `detectConfident`. */
function detectTiff(bytes: Uint8Array): TiffExt | undefined {
  // file-type's `fromBuffer` gives up on fewer than 2 bytes.
  if (bytes.length < 2) return undefined
  if (bytes[0] === 0x49 && bytes[1] === 0x49) return readTiffHeader(bytes, true) // 'II'
  if (bytes[0] === 0x4d && bytes[1] === 0x4d) return readTiffHeader(bytes, false) // 'MM'
  return undefined
}

/**
 * True when file-type would report a TIFF-based type for these bytes: `image/tiff`
 * or one of the raw formats it tells apart by their tags (DNG, ARW, CR2, NEF).
 *
 * The raw formats count as TIFF on purpose. file-type's tag checks also match
 * plain TIFFs: tag 50341, which it reads as ARW, is PrintIM, written by many
 * scanners and cameras. Those files decode fine, so they go to the decoder; one
 * that does not decode fails there as any broken TIFF does.
 */
export function isTiff(input: ArrayBuffer | Uint8Array): boolean {
  return detectTiff(input instanceof Uint8Array ? input : new Uint8Array(input)) !== undefined
}

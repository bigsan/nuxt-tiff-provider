---
"@tiff-provider/core": patch
"nuxt-tiff-provider": patch
---

Show an image an upstream serves in another format under a `.tif` URL instead of a broken image.

An upstream can serve another format, such as a PNG or JPEG, under a `.tif` URL. The Service Worker committed to a WebP response and then failed to decode it, so the `<img>` broke. It now checks the downloaded bytes with the TIFF detection from `file-type` and, when they are not a TIFF, streams them as they are instead of transcoding them, and does not cache them. A TIFF-based file that `file-type` names as a raw format (DNG, ARW, CR2, NEF) is still decoded, since plain TIFFs can carry the same tags. The response keeps its WebP headers, including `X-Tiff-Transcoded`, because they are sent before the download ends so the page can still cancel it; browsers detect an image's format from its bytes, so the `<img>` still renders. A format an `<img>` cannot show, such as a PDF, still does not display.

---
"@tiff-provider/core": patch
"nuxt-tiff-provider": patch
---

Show a non-TIFF upstream body instead of a broken image.

An upstream can serve another format, such as a PNG, JPEG or PDF, under a `.tif` URL. The Service Worker committed to a WebP response and then failed to decode it, so the `<img>` broke. It now checks the downloaded bytes with the TIFF detection from `file-type` and, when they are not a TIFF, streams them as they are instead of transcoding them, and does not cache them. The response keeps its WebP headers, because they are sent before the download ends so the page can still cancel it; browsers detect an image's format from its bytes, so the `<img>` still renders.

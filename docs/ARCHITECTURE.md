# Architecture

## Goals

1. Produce a clean PDF with no branding from a phone photo, in under a minute.
2. Keep sensitive documents (signed letters, transcripts, IDs) on the device.
3. Hand the PDF to email or WhatsApp with the file attached.
4. Stay small enough that one person can maintain it.

## System overview

```mermaid
flowchart LR
  A[Phone camera / gallery] --> B[Decode + downscale<br/>createImageBitmap, 2000 px]
  B --> C[Corner selection<br/>Cropper]
  C --> D[Perspective warp<br/>homography + bilinear]
  D --> E[Enhance<br/>flatten lighting, levels]
  E --> F[JPEG encode<br/>canvas.toBlob]
  F --> G[PDF assembly<br/>pdf-lib]
  G --> H{Delivery}
  H --> I[Web Share API<br/>file attached]
  H --> J[Download + mailto draft]
  H --> K[Download]
```

Everything runs client-side. There is no backend, no analytics, no network call after the app shell is cached.

## Layers

| Layer | Path | Depends on DOM? | Tested |
|---|---|---|---|
| Domain logic | `src/core/*` | Only `share.ts` / `storage.ts` touch browser APIs, at call time | Yes (Vitest, Node) |
| UI components | `src/ui/*` | Yes | Manually |
| Composition | `src/main.ts` | Yes | Manually |

`core/` operates on a plain `Raster` (`{ data, width, height }`) instead of `ImageData`, so geometry and filters are testable without a browser.

## Key decisions

**ADR-1: No backend.** Recommendation letters are confidential. A server would add hosting cost, a privacy policy, and an attack surface for no functional gain. Trade-off: no cross-device sync.

**ADR-2: Native camera via `<input capture>` rather than `getUserMedia`.** It gives full-resolution stills with the phone's own autofocus, HDR and flash, works over any origin, and is far less code. Trade-off: no live edge overlay. A viewfinder can be added later behind the same `addFiles()` entry point.

**ADR-3: Manual corners first, auto-detection later.** Hand-placed corners are deterministic and accurate for signed letters, where an error is costly. Auto-detection (OpenCV.js, ~8 MB) is optional and will be lazy-loaded so the base app stays at roughly 185 KB gzipped.

**ADR-4: Own perspective warp instead of a CV library.** An 8x8 linear solve plus bilinear sampling is about 100 lines, fully tested, and keeps the bundle small.

**ADR-5: "Document" filter divides by a smoothed local brightness map.** Estimating the paper colour per 8 px block (max), blurring, then dividing each pixel by it removes shadows and uneven phone lighting. A levels curve then whitens paper while keeping ink dark. This preserves handwriting and signatures better than a hard black-and-white threshold.

**ADR-6: Web Share API for delivery.** It is the only standards-based way to pass a file to Gmail or WhatsApp. Fallback: save the PDF and open a `mailto:` draft.

**ADR-7: JPEG at quality 0.88 embedded into PDF.** Typical A4 page is 300-600 KB. Portals often cap uploads at 1-5 MB, so a compression-target option is on the roadmap.

**ADR-8: Page memory budget.** Each page keeps a 2000 px source canvas (about 16 MB RGBA). Pages are re-rendered on demand so crop and filter edits are lossless.

**ADR-9: "Enhanced" corrects paper color per channel.** A smoothed per-channel paper estimate neutralizes color casts and uneven lighting while keeping colored marks. Brightness, contrast, and saturation adjustments are applied to the rendered page in memory and are included in both the preview and exported PDF.

## Security and privacy

- No third-party requests at runtime. No telemetry.
- `localStorage` stores only saved email addresses, preferred page size and sender name. Scans are held in memory and discarded when the tab closes.
- PDF metadata contains title, optional author, creator `ScanVelope` and creation time. No location or device data.

## Testing

`npm test` covers homography maths, warp correctness, quad validation, lighting normalisation, page ordering, filename generation and sanitising, mailto and WhatsApp encoding, and PDF structure (page count, orientation, metadata). UI behaviour is checked manually on Android Chrome and iOS Safari; adding Playwright end-to-end tests is a good first contribution.

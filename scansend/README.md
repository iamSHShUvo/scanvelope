# Scanvelope

Scan any paper document with your phone, get a clean **watermark-free PDF** with a sensible file name, and send it to an email address or WhatsApp straight from the same screen.

Built for a very specific, very common moment: a professor signs your recommendation letter, you scan it on the spot, and they can upload the PDF to the university portal minutes later.

- **No watermark.** Nothing is stamped on your pages. Ever.
- **Private by design.** There is no server. Photos are processed in your browser and never uploaded anywhere. Only a small settings file (saved recipients, preferred page size) is kept in `localStorage`.
- **Installable.** It's a PWA: open the URL on your phone, choose *Add to Home Screen*, and it works offline.
- **Free and open source** under the MIT license.

## How it works

1. **Scan page** opens the phone's native camera (full resolution, autofocus, flash).
2. **Corners:** drag four handles onto the page corners. The page is perspective-corrected into a flat rectangle.
3. **Filters:** *Document* (flattens shadows, whitens paper, keeps ink and signatures dark), *Color*, *Gray*, *Original*.
4. Add more pages, then **Make PDF**: pick a document type, optionally a name or university, and the file name is generated, e.g. `Recommendation-Letter_Rice-University_2026-12-18.pdf`.
5. **Share PDF** opens the native share sheet with the PDF *attached*: choose Gmail, WhatsApp, Outlook, Drive, anything installed.

### Why a share sheet and not a "send" button?

Browsers cannot silently send email, and `mailto:` links cannot carry attachments. The Web Share API (`navigator.share({ files })`) is the only standards-based way to hand a real file to Gmail or WhatsApp from a web app. It is supported on Android Chrome and iOS Safari 15+, and requires HTTPS. On browsers without file sharing, Scanvelope saves the PDF and opens an email draft so you can attach it.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (also reachable from your phone on the same Wi-Fi)
npm test           # unit tests
npm run build      # production build in dist/
```

Camera capture and file sharing need HTTPS on a real phone. The easiest way is to deploy to GitHub Pages (below).

## Deploy to GitHub Pages

1. Push this repo to GitHub (default branch `main`).
2. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) type-checks, tests, builds and publishes on every push to `main`. Your app will be at `https://<user>.github.io/<repo>/`.
4. Open that URL on your phone and **Add to Home Screen**.

## Project layout

```
src/
  core/            Pure, framework-free, unit-tested logic
    geometry.ts      homography, perspective warp, quad validation
    enhance.ts       lighting normalisation and scan filters
    pdf.ts           PDF assembly with pdf-lib (no watermark)
    filename.ts      file-name generation and sanitising
    share.ts         Web Share, mailto, WhatsApp, download
    storage.ts       local settings and saved recipients
  ui/cropper.ts    Canvas viewer with draggable corner handles
  main.ts          App state and view wiring
tests/             Vitest suites for everything in core/
docs/ARCHITECTURE.md
```

More detail on the design decisions is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Known limitations

- Corners are set by hand. Automatic page detection is on the roadmap (see below).
- Photos are downscaled to 2000 px on the long side (about 200 dpi on A4) to keep memory use safe on phones.
- Very long scans (20+ pages) can strain low-memory phones; split them into several PDFs.

## Roadmap

- Automatic page-edge detection (OpenCV.js, lazy-loaded)
- Live camera viewfinder with edge overlay
- Optional OCR so the PDF is searchable (Tesseract.js, on-device)
- Page reordering by drag and drop
- Optional PDF compression target (e.g. "under 1 MB" for strict portals)

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck && npm test` before opening a PR, and add tests for any change in `src/core/`.

## License

MIT. See [LICENSE](LICENSE).

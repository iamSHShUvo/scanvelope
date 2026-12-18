# Scanvelope

[![CI](https://github.com/iamSHShUvo/scanvelope/actions/workflows/ci.yml/badge.svg)](https://github.com/iamSHShUvo/scanvelope/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Scan paper documents on your phone, create a clean watermark-free PDF, and share it directly from your browser.

**Live demo:** https://scanvelope.netlify.app

## Features

- **No watermark.** Nothing is stamped on your pages.
- **Private by design.** No server, analytics, or ads. Scans stay in memory and are never uploaded. Only saved recipients and preferences are stored in `localStorage`. The app makes no third-party network requests; sharing or exporting is always initiated by you.
- **Installable.** It's a PWA: open the URL on your phone, choose *Add to Home Screen*, and it works offline.
- **Free and open source** under the MIT license.

## How it works

1. **Scan page** opens the phone's native camera (full resolution, autofocus, flash).
2. **Corners:** drag four handles onto the page corners. The page is perspective-corrected into a flat rectangle.
3. **Filters:** *Document* (flattens shadows, whitens paper, keeps ink and signatures dark), *Color*, *Gray*, *Original*.
4. Add more pages, then **Make PDF**: pick a document type, optionally a name or university, and the file name is generated, e.g. `Recommendation-Letter_Rice-University_2026-12-18.pdf`.
5. **Share PDF** opens the native share sheet with the PDF attached: choose Gmail, WhatsApp, Outlook, Drive, or another installed app.

### Why a share sheet and not a "send" button?

Browsers cannot silently send email, and `mailto:` links cannot carry attachments. The Web Share API (`navigator.share({ files })`) is the standards-based way to hand a real file to Gmail or WhatsApp from a web app. It is supported on Android Chrome and iOS Safari 15+, and requires HTTPS. On browsers without file sharing, Scanvelope saves the PDF and opens an email draft so you can attach it.

## Run it locally

Use Node.js 20 or newer:

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

Camera capture and file sharing need HTTPS on a real phone.

## Deploy to Netlify

1. Connect the GitHub repository `iamSHShUvo/scanvelope` in Netlify.
2. Set the production branch to `main`.
3. Netlify reads the build command (`npm run build`) and publish directory (`dist`) from `netlify.toml`. Pull requests receive deploy previews when deploy previews are enabled for the site.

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
tests/             Vitest suites for core logic
docs/ARCHITECTURE.md
```

More detail on the design decisions is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Known limitations

- Corners are set by hand. Automatic page detection is on the roadmap.
- Photos are downscaled to 2000 px on the long side (about 200 dpi on A4) to keep memory use safe on phones.
- Very long scans (20+ pages) can strain low-memory phones; split them into several PDFs.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and contribution guidelines. Issues and pull requests are welcome.

## License

MIT. See [LICENSE](LICENSE).

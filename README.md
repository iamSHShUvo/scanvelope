# Scanvelope

[![CI](https://github.com/iamSHShUvo/scanvelope/actions/workflows/ci.yml/badge.svg)](https://github.com/iamSHShUvo/scanvelope/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**A private, browser-based document scanner that turns photos into clean, watermark-free PDFs.**

[Open the live app](https://scanvelope.netlify.app)

Scanvelope is an installable progressive web app for scanning paper documents on your phone, refining each page, and creating a polished PDF. No account or upload service is required.

## What you can do

- Capture pages with your device camera or import photos from your gallery.
- Straighten and rotate pages, auto-enhance paper color, then fine-tune brightness, contrast, and color. Document, Color, Gray, and Original finishes are also available.
- Reorder pages before exporting, so multi-page documents are ready in the right sequence.
- Create clean PDFs with A4, US Letter, or scan-matched page sizes.
- Share the PDF with your device's share sheet, save it locally, or prepare an email draft.
- Install the app on your phone and use it offline after the first visit.

## Privacy

Scans are processed in your browser and kept in memory; they are not uploaded or saved by the app. Only preferences and saved recipient addresses are stored in local storage. Scanvelope has no account system, analytics, or ads, and does not contact remote services while scanning. Sharing or exporting happens only when you choose an action.

## Use Scanvelope

1. Open the [live app](https://scanvelope.netlify.app) on your phone.
2. Capture a page or choose an image. Adjust the corners, choose a finish, and fine-tune the result if needed.
3. Add more pages and use the arrow controls to put them in the right order.
4. Choose **Make PDF**, review the document details, then share or save the file.

For best camera and file-sharing support, use the app over HTTPS in a current version of Chrome or Safari.

## Develop locally

Use Node.js 20 or newer:

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for pull request guidance and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for implementation details.

## Deployment

The production site is hosted on Netlify. Connect this repository in Netlify and use the `main` branch; the build command (`npm run build`) and publish directory (`dist`) are configured in `netlify.toml`. Pull requests receive deploy previews when enabled for the site.

## License

Scanvelope is open source under the [MIT License](LICENSE).

import { PDFDocument } from 'pdf-lib';

export interface PdfPageInput {
  bytes: Uint8Array;
  kind: 'jpg' | 'png';
  width: number;
  height: number;
}

export type PageSize = 'a4' | 'letter' | 'fit';

export interface PdfOptions {
  title?: string;
  author?: string;
  pageSize: PageSize;
}

const SIZES = {
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 }
} as const;

/**
 * Builds a PDF with one scan per page. Nothing is stamped on the pages:
 * no watermark, no branding. Only document metadata is set.
 */
export async function buildPdf(pages: PdfPageInput[], opts: PdfOptions): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error('Add at least one page first.');
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setCreator('ScanVelope');
  pdf.setProducer('ScanVelope (open source)');
  if (opts.title) pdf.setTitle(opts.title);
  if (opts.author) pdf.setAuthor(opts.author);
  pdf.setCreationDate(new Date());

  for (const p of pages) {
    const img = p.kind === 'jpg' ? await pdf.embedJpg(p.bytes) : await pdf.embedPng(p.bytes);
    if (opts.pageSize === 'fit') {
      // Page equals image at 150 dpi.
      const pw = (p.width / 150) * 72;
      const ph = (p.height / 150) * 72;
      pdf.addPage([pw, ph]).drawImage(img, { x: 0, y: 0, width: pw, height: ph });
      continue;
    }
    const base = SIZES[opts.pageSize];
    const landscape = p.width > p.height;
    const pw = landscape ? base.h : base.w;
    const ph = landscape ? base.w : base.h;
    const scale = Math.min(pw / p.width, ph / p.height);
    const w = p.width * scale;
    const h = p.height * scale;
    pdf.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return pdf.save();
}

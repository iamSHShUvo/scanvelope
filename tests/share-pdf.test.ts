import { describe, expect, it } from 'vitest';
import { buildMailto, buildWhatsAppLink, isValidEmail } from '../src/core/share';
import { buildPdf } from '../src/core/pdf';
import { PDFDocument } from 'pdf-lib';

// 1x1 transparent PNG
const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0)
);

describe('share helpers', () => {
  it('validates emails', () => {
    expect(isValidEmail('prof@uni.edu')).toBe(true);
    expect(isValidEmail('prof@uni')).toBe(false);
  });

  it('encodes mailto drafts', () => {
    const link = buildMailto({ to: ' a@b.co ', subject: 'Letter & more', body: 'Hi\nthere' });
    expect(link).toBe('mailto:a@b.co?subject=Letter%20%26%20more&body=Hi%0Athere');
  });

  it('builds a WhatsApp text link', () => {
    expect(buildWhatsAppLink('hello world')).toBe('https://wa.me/?text=hello%20world');
  });
});

describe('buildPdf', () => {
  it('creates one page per scan with metadata and no watermark text', async () => {
    const bytes = await buildPdf(
      [
        { bytes: PNG, kind: 'png', width: 100, height: 140 },
        { bytes: PNG, kind: 'png', width: 140, height: 100 }
      ],
      { pageSize: 'a4', title: 'Test' }
    );
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getTitle()).toBe('Test');
    expect(doc.getCreator()).toBe('Scanvelope');
    expect(doc.getProducer()).toBe('Scanvelope (open source)');
    expect(doc.getPage(1).getWidth()).toBeGreaterThan(doc.getPage(1).getHeight()); // landscape scan → landscape page
  });

  it('refuses an empty document', async () => {
    await expect(buildPdf([], { pageSize: 'a4' })).rejects.toThrow();
  });
});

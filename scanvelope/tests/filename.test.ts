import { describe, expect, it } from 'vitest';
import { buildFilename, normalizeFilename, slugify } from '../src/core/filename';

describe('filename', () => {
  it('builds a predictable name', () => {
    const name = buildFilename({ docTypeSlug: 'Recommendation-Letter', subject: 'Rice University', date: new Date(2026, 11, 18) });
    expect(name).toBe('Recommendation-Letter_Rice-University_2026-12-18.pdf');
  });

  it('omits an empty subject', () => {
    expect(buildFilename({ docTypeSlug: 'Transcript', subject: '  ', date: new Date(2026, 0, 5) })).toBe('Transcript_2026-01-05.pdf');
  });

  it('slugifies accents and symbols', () => {
    expect(slugify('Dr. José Müller / TUM!')).toBe('Dr-Jose-Muller-TUM');
  });

  it('normalizes typed names', () => {
    expect(normalizeFilename('my letter: final?.PDF')).toBe('my_letter_final.pdf');
    expect(normalizeFilename('   ')).toBe('Document.pdf');
  });
});

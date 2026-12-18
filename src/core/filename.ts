export interface DocType {
  id: string;
  label: string;
  slug: string;
}

export const DOC_TYPES: DocType[] = [
  { id: 'recommendation', label: 'Recommendation letter', slug: 'Recommendation-Letter' },
  { id: 'transcript', label: 'Transcript', slug: 'Transcript' },
  { id: 'certificate', label: 'Certificate', slug: 'Certificate' },
  { id: 'cv', label: 'CV / Resume', slug: 'CV' },
  { id: 'id', label: 'ID / Passport', slug: 'ID-Document' },
  { id: 'form', label: 'Signed form', slug: 'Signed-Form' },
  { id: 'other', label: 'Other document', slug: 'Document' }
];

export interface FilenameParts {
  docTypeSlug: string;
  subject?: string; // e.g. professor or university
  date?: Date;
}

/** Makes any text safe for file systems, WhatsApp and email attachments. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** e.g. Recommendation-Letter_Rice-University_2026-12-18.pdf */
export function buildFilename({ docTypeSlug, subject, date = new Date() }: FilenameParts): string {
  const parts = [slugify(docTypeSlug) || 'Document'];
  const s = subject ? slugify(subject) : '';
  if (s) parts.push(s);
  parts.push(isoDate(date));
  return `${parts.join('_')}.pdf`;
}

/** Cleans a user-typed name: keeps it readable, forces a single .pdf extension. */
export function normalizeFilename(name: string): string {
  const base = name
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 100);
  return `${base || 'Document'}.pdf`;
}

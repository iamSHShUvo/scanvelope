export const isValidEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function canShareFile(file: File): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

/** Opens the native share sheet with the PDF attached (WhatsApp, Gmail, Outlook, Drive…). */
export async function sharePdf(file: File, opts: { title: string; text: string }): Promise<'shared' | 'cancelled'> {
  try {
    await navigator.share({ files: [file], title: opts.title, text: opts.text });
    return 'shared';
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    throw e;
  }
}

/** mailto: links cannot carry attachments; this prepares the draft, the PDF is attached separately. */
export function buildMailto(opts: { to: string; subject: string; body: string }): string {
  const q = `subject=${encodeURIComponent(opts.subject)}&body=${encodeURIComponent(opts.body)}`;
  return `mailto:${opts.to.trim()}?${q}`;
}

export function buildWhatsAppLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

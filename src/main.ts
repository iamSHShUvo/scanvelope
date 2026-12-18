import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import {
  DEFAULT_COLOR_ADJUSTMENTS,
  enhance,
  FILTER_LABELS,
  type ColorAdjustments,
  type FilterMode
} from './core/enhance';
import { DOC_TYPES, buildFilename, normalizeFilename } from './core/filename';
import { isValidQuad, outputSize, rotateQuadCW, warpPerspective, type Quad } from './core/geometry';
import { moveItem } from './core/order';
import { buildPdf, type PdfPageInput } from './core/pdf';
import { buildMailto, canShareFile, downloadFile, isValidEmail, sharePdf } from './core/share';
import { loadSettings, saveSettings, upsertRecipient } from './core/storage';
import { Cropper, defaultQuad } from './ui/cropper';

registerSW({ immediate: true });

/* ---------- state ---------- */
interface Page {
  id: number;
  source: HTMLCanvasElement; // downscaled original photo
  quad: Quad; // normalized corners
  filter: FilterMode;
  adjustments: ColorAdjustments;
  thumb: string; // data URL of the processed result
}
const MAX_SOURCE_SIDE = 2000; // keeps ~16 MB per page in memory on phones
const OUTPUT_SIDE = 2000;
let pages: Page[] = [];
let current: Page | null = null;
let nextId = 1;
let settings = loadSettings();
let filenameEdited = false;

/* ---------- dom ---------- */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const views = { pages: $('view-pages'), edit: $('view-edit'), export: $('view-export') };
const canvas = $<HTMLCanvasElement>('canvas');
const stage = $('stage');
const toastEl = $('toast');

function show(view: keyof typeof views) {
  (Object.keys(views) as (keyof typeof views)[]).forEach((k) => (views[k].hidden = k !== view));
  window.scrollTo({ top: 0 });
}

let toastTimer = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastEl.hidden = true), 5000);
}

/* ---------- image pipeline ---------- */
async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SOURCE_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Perspective-correct + enhance a page into a flat result canvas. */
function renderPage(p: Page, maxSide = OUTPUT_SIDE): HTMLCanvasElement {
  const { width: sw, height: sh } = p.source;
  const src = p.source.getContext('2d')!.getImageData(0, 0, sw, sh);
  const px = p.quad.map((q) => ({ x: q.x * (sw - 1), y: q.y * (sh - 1) })) as Quad;
  const { width, height } = outputSize(px, maxSide);
  const out = enhance(warpPerspective(src, px, width, height), p.filter, p.adjustments);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  c.getContext('2d')!.putImageData(new ImageData(out.data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
  return c;
}

function updateThumb(p: Page) {
  p.thumb = renderPage(p, 360).toDataURL('image/jpeg', 0.7);
}

async function addFiles(files: FileList | null) {
  if (!files || files.length === 0) return;
  let last: Page | null = null;
  for (const f of Array.from(files)) {
    try {
      const page: Page = {
        id: nextId++,
        source: await loadPhoto(f),
        quad: defaultQuad(),
        filter: 'enhanced',
        adjustments: { ...DEFAULT_COLOR_ADJUSTMENTS },
        thumb: ''
      };
      updateThumb(page);
      pages.push(page);
      last = page;
    } catch {
      toast(`Could not read ${f.name}. Try a JPEG or PNG photo.`);
    }
  }
  renderList();
  // A fresh camera shot goes straight to corner adjustment.
  if (last && files.length === 1) openEditor(last);
}

/* ---------- pages view ---------- */
function movePage(page: Page, to: number, direction: 'up' | 'down') {
  const from = pages.indexOf(page);
  if (from < 0) throw new Error('The page is no longer in this scan.');

  pages = moveItem(pages, from, to);
  renderList();

  const focusDirection = to === 0 ? 'down' : to === pages.length - 1 ? 'up' : direction;
  $('page-list')
    .querySelector<HTMLButtonElement>(`[data-page-id="${page.id}"][data-direction="${focusDirection}"]`)
    ?.focus();
}

function renderList() {
  const list = $('page-list');
  list.innerHTML = '';
  pages.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'page-item';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'page-thumb';
    btn.setAttribute('aria-label', `Edit page ${i + 1}`);
    const img = document.createElement('img');
    img.src = p.thumb;
    img.alt = '';
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = `Page ${i + 1}`;
    btn.append(img);
    btn.addEventListener('click', () => openEditor(p));

    const footer = document.createElement('div');
    footer.className = 'page-item-footer';
    footer.append(num);

    const controls = document.createElement('div');
    controls.className = 'page-controls';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', `Reorder page ${i + 1}`);
    controls.hidden = pages.length < 2;
    (['up', 'down'] as const).forEach((direction) => {
      const move = document.createElement('button');
      move.type = 'button';
      move.className = 'order-btn';
      move.dataset.pageId = String(p.id);
      move.dataset.direction = direction;
      move.disabled = direction === 'up' ? i === 0 : i === pages.length - 1;
      move.setAttribute('aria-label', `Move page ${i + 1} ${direction === 'up' ? 'earlier' : 'later'}`);
      move.title = direction === 'up' ? 'Move page earlier' : 'Move page later';
      move.textContent = direction === 'up' ? '↑' : '↓';
      move.addEventListener('click', () => movePage(p, i + (direction === 'up' ? -1 : 1), direction));
      controls.append(move);
    });

    footer.append(controls);
    li.append(btn, footer);
    list.append(li);
  });
  $('empty').hidden = pages.length > 0;
  $('list-heading').hidden = pages.length === 0;
  $('page-count').textContent = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;
  $<HTMLButtonElement>('to-export').disabled = pages.length === 0;
}

$<HTMLInputElement>('camera-input').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  void addFiles(input.files).finally(() => (input.value = ''));
});
$<HTMLInputElement>('gallery-input').addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement;
  void addFiles(input.files).finally(() => (input.value = ''));
});
$<HTMLButtonElement>('scan-page').addEventListener('click', () => $<HTMLInputElement>('camera-input').click());
$<HTMLButtonElement>('choose-gallery').addEventListener('click', () => $<HTMLInputElement>('gallery-input').click());

/* ---------- editor ---------- */
const cropper = new Cropper(canvas, stage, (q) => {
  if (current) current.quad = q;
});
let editorMode: 'crop' | 'preview' = 'crop';

function openEditor(p: Page) {
  current = p;
  show('edit');
  setEditorMode('crop');
  renderFilters();
  syncAdjustmentControls();
}

function setEditorMode(mode: 'crop' | 'preview') {
  if (!current) return;
  editorMode = mode;
  const crop = mode === 'crop';
  $('tab-crop').classList.toggle('active', crop);
  $('tab-crop').setAttribute('aria-selected', String(crop));
  $('tab-preview').classList.toggle('active', !crop);
  $('tab-preview').setAttribute('aria-selected', String(!crop));
  $('edit-hint').textContent = crop ? 'Drag each corner onto the page corner.' : 'This is what will be saved to the PDF.';
  $('adjustments').hidden = crop;
  if (crop) {
    cropper.show(current.source, current.quad, 'crop');
  } else if (isValidQuad(current.quad)) {
    cropper.show(renderPage(current, 1200), defaultQuad(), 'preview');
  } else {
    toast('The corners cross over. Drag them back into a four-sided shape.');
    setEditorMode('crop');
  }
}

const brightnessInput = $<HTMLInputElement>('brightness');
const contrastInput = $<HTMLInputElement>('contrast');
const saturationInput = $<HTMLInputElement>('saturation');

function syncAdjustmentControls() {
  if (!current) return;
  const { brightness, contrast, saturation } = current.adjustments;
  brightnessInput.value = String(brightness);
  contrastInput.value = String(contrast);
  saturationInput.value = String(saturation);
  $('brightness-value').textContent = `${brightness > 0 ? '+' : ''}${brightness}`;
  $('contrast-value').textContent = `${contrast}%`;
  $('saturation-value').textContent = `${saturation}%`;
}

function updateAdjustments() {
  if (!current) return;
  current.adjustments = {
    brightness: Number(brightnessInput.value),
    contrast: Number(contrastInput.value),
    saturation: Number(saturationInput.value)
  };
  syncAdjustmentControls();
  setEditorMode('preview');
}

[brightnessInput, contrastInput, saturationInput].forEach((input) =>
  input.addEventListener('input', updateAdjustments)
);

$('auto-enhance').addEventListener('click', () => {
  if (!current) return;
  current.filter = 'enhanced';
  current.adjustments = { ...DEFAULT_COLOR_ADJUSTMENTS };
  renderFilters();
  syncAdjustmentControls();
  setEditorMode('preview');
});

function renderFilters() {
  const box = $('filters');
  box.innerHTML = '';
  (Object.keys(FILTER_LABELS) as FilterMode[]).forEach((mode) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(current?.filter === mode));
    b.textContent = FILTER_LABELS[mode];
    b.addEventListener('click', () => {
      if (!current) return;
      current.filter = mode;
      renderFilters();
      setEditorMode('preview');
    });
    box.append(b);
  });
}

$('tab-crop').addEventListener('click', () => setEditorMode('crop'));
$('tab-preview').addEventListener('click', () => setEditorMode('preview'));

$('rotate').addEventListener('click', () => {
  if (!current) return;
  const s = current.source;
  const r = document.createElement('canvas');
  r.width = s.height;
  r.height = s.width;
  const ctx = r.getContext('2d')!;
  ctx.translate(r.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(s, 0, 0);
  current.source = r;
  current.quad = rotateQuadCW(editorMode === 'crop' ? cropper.getQuad() : current.quad);
  setEditorMode(editorMode);
});

$('delete-page').addEventListener('click', () => {
  if (!current) return;
  pages = pages.filter((p) => p !== current);
  current = null;
  renderList();
  show('pages');
});

$('edit-done').addEventListener('click', () => {
  if (!current) return;
  if (editorMode === 'crop') current.quad = cropper.getQuad();
  if (!isValidQuad(current.quad)) return toast('The corners cross over. Drag them back into a four-sided shape.');
  updateThumb(current);
  renderList();
  show('pages');
});

/* ---------- export ---------- */
const docTypeSel = $<HTMLSelectElement>('doc-type');
const subjectIn = $<HTMLInputElement>('subject');
const filenameIn = $<HTMLInputElement>('filename');
const emailIn = $<HTMLInputElement>('email');
const messageIn = $<HTMLTextAreaElement>('message');
const pageSizeSel = $<HTMLSelectElement>('page-size');
const senderIn = $<HTMLInputElement>('sender');

DOC_TYPES.forEach((t) => docTypeSel.append(new Option(t.label, t.id)));

function docType() {
  return DOC_TYPES.find((t) => t.id === docTypeSel.value) ?? DOC_TYPES[DOC_TYPES.length - 1];
}

function suggestedFilename() {
  return buildFilename({ docTypeSlug: docType().slug, subject: subjectIn.value });
}

function suggestedMessage() {
  const who = senderIn.value.trim() || 'me';
  const pagesText = pages.length === 1 ? 'a scanned copy' : `a scanned copy (${pages.length} pages)`;
  return `Dear Professor,\n\nPlease find attached ${pagesText} of the ${docType().label.toLowerCase()}, ready to upload to the portal.\n\nThank you,\n${who === 'me' ? '' : who}`.trimEnd();
}

let messageEdited = false;
function refreshExportFields() {
  if (!filenameEdited) filenameIn.value = suggestedFilename();
  if (!messageEdited) messageIn.value = suggestedMessage();
  $('export-summary').textContent = `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} · PDF is created on your phone with no watermark.`;
}

function openExport() {
  docTypeSel.value = settings.docTypeId;
  pageSizeSel.value = settings.pageSize;
  senderIn.value = settings.senderName;
  const dl = $('saved-recipients');
  dl.innerHTML = '';
  settings.recipients.forEach((r) => dl.append(new Option(r.name || r.email, r.email)));
  if (!emailIn.value && settings.recipients[0]) emailIn.value = settings.recipients[0].email;
  filenameEdited = false;
  messageEdited = false;
  refreshExportFields();
  show('export');
}

[docTypeSel, subjectIn, senderIn].forEach((el) => el.addEventListener('input', refreshExportFields));
filenameIn.addEventListener('input', () => (filenameEdited = true));
messageIn.addEventListener('input', () => (messageEdited = true));
$('to-export').addEventListener('click', openExport);
$('back-pages').addEventListener('click', () => show('pages'));

function rememberSettings() {
  settings = { ...settings, docTypeId: docTypeSel.value, pageSize: pageSizeSel.value as typeof settings.pageSize, senderName: senderIn.value.trim() };
  if (isValidEmail(emailIn.value)) settings.recipients = upsertRecipient(settings.recipients, { name: '', email: emailIn.value });
  saveSettings(settings);
}

async function makePdfFile(): Promise<File> {
  const inputs: PdfPageInput[] = [];
  for (const p of pages) {
    const c = renderPage(p);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.88));
    if (!blob) throw new Error('Could not encode a page.');
    inputs.push({ bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'jpg', width: c.width, height: c.height });
  }
  const name = normalizeFilename(filenameIn.value || suggestedFilename());
  filenameIn.value = name;
  const bytes = await buildPdf(inputs, {
    pageSize: pageSizeSel.value as 'a4' | 'letter' | 'fit',
    title: name.replace(/\.pdf$/, ''),
    author: senderIn.value.trim() || undefined
  });
  return new File([bytes as BlobPart], name, { type: 'application/pdf' });
}

async function withBusy(btn: HTMLButtonElement, label: string, fn: () => Promise<void>) {
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = label;
  try {
    await fn();
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Something went wrong. Try again.');
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

$<HTMLButtonElement>('share').addEventListener('click', (e) =>
  withBusy(e.currentTarget as HTMLButtonElement, 'Creating PDF…', async () => {
    const file = await makePdfFile();
    rememberSettings();
    if (!canShareFile(file)) {
      downloadFile(file);
      return toast('Sharing files is not supported in this browser. The PDF was saved; attach it to your message.');
    }
    const r = await sharePdf(file, { title: file.name, text: messageIn.value });
    if (r === 'shared') toast('Sent to the app you chose.');
  })
);

$<HTMLButtonElement>('email-draft').addEventListener('click', (e) =>
  withBusy(e.currentTarget as HTMLButtonElement, 'Creating PDF…', async () => {
    if (!isValidEmail(emailIn.value)) throw new Error('Enter a valid email address first.');
    const file = await makePdfFile();
    rememberSettings();
    downloadFile(file);
    const subject = file.name.replace(/\.pdf$/, '').replace(/[_-]+/g, ' ');
    window.location.href = buildMailto({ to: emailIn.value, subject, body: messageIn.value });
    toast('Your email app is opening. Attach the PDF that was just saved.');
  })
);

$<HTMLButtonElement>('download').addEventListener('click', (e) =>
  withBusy(e.currentTarget as HTMLButtonElement, 'Creating PDF…', async () => {
    const file = await makePdfFile();
    rememberSettings();
    downloadFile(file);
    toast(`Saved ${file.name}`);
  })
);

renderList();

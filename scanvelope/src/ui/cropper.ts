import type { Point, Quad } from '../core/geometry';

type Mode = 'crop' | 'preview';

/**
 * Canvas viewer with four draggable corner handles.
 * The canvas always matches the displayed image's aspect ratio, so normalized
 * coordinates map directly to canvas fractions.
 */
export class Cropper {
  private img: CanvasImageSource | null = null;
  private imgW = 1;
  private imgH = 1;
  private quad: Quad = defaultQuad();
  private mode: Mode = 'crop';
  private active = -1;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement, private stage: HTMLElement, private onChange: (q: Quad) => void) {
    this.ctx = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    window.addEventListener('resize', () => this.layout());
  }

  show(img: HTMLCanvasElement, quad: Quad, mode: Mode) {
    this.img = img;
    this.imgW = img.width;
    this.imgH = img.height;
    this.quad = quad.map((p) => ({ ...p })) as Quad;
    this.mode = mode;
    this.layout();
  }

  getQuad(): Quad {
    return this.quad.map((p) => ({ ...p })) as Quad;
  }

  private layout() {
    if (!this.img) return;
    const maxW = Math.min(this.stage.clientWidth - 16 || 320, 520);
    const maxH = Math.round(window.innerHeight * 0.6);
    const scale = Math.min(maxW / this.imgW, maxH / this.imgH);
    const cssW = Math.max(120, Math.floor(this.imgW * scale));
    const cssH = Math.max(120, Math.floor(this.imgH * scale));
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.draw();
  }

  private draw() {
    if (!this.img) return;
    const { width: W, height: H } = this.canvas;
    const c = this.ctx;
    c.clearRect(0, 0, W, H);
    c.drawImage(this.img, 0, 0, W, H);
    if (this.mode !== 'crop') return;
    const pts = this.quad.map((p) => ({ x: p.x * W, y: p.y * H }));
    c.fillStyle = 'rgba(31, 63, 209, 0.16)';
    c.strokeStyle = '#1f3fd1';
    c.lineWidth = 2.5 * (window.devicePixelRatio || 1);
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.fill();
    c.stroke();
    const r = 11 * (window.devicePixelRatio || 1);
    pts.forEach((p, i) => {
      c.beginPath();
      c.arc(p.x, p.y, r, 0, Math.PI * 2);
      c.fillStyle = i === this.active ? '#1f3fd1' : '#ffffff';
      c.fill();
      c.lineWidth = 3 * (window.devicePixelRatio || 1);
      c.strokeStyle = '#1f3fd1';
      c.stroke();
    });
  }

  private toNorm(e: PointerEvent): Point {
    const r = this.canvas.getBoundingClientRect();
    return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) };
  }

  private down = (e: PointerEvent) => {
    if (this.mode !== 'crop') return;
    const r = this.canvas.getBoundingClientRect();
    const p = this.toNorm(e);
    let best = -1;
    let bestD = 36 * 36; // 36 css px touch radius
    this.quad.forEach((q, i) => {
      const dx = (q.x - p.x) * r.width;
      const dy = (q.y - p.y) * r.height;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0) return;
    this.active = best;
    this.canvas.setPointerCapture(e.pointerId);
    this.draw();
  };

  private move = (e: PointerEvent) => {
    if (this.active < 0) return;
    this.quad[this.active] = this.toNorm(e);
    this.draw();
  };

  private up = () => {
    if (this.active < 0) return;
    this.active = -1;
    this.draw();
    this.onChange(this.getQuad());
  };
}

export function defaultQuad(): Quad {
  const m = 0.06;
  return [
    { x: m, y: m },
    { x: 1 - m, y: m },
    { x: 1 - m, y: 1 - m },
    { x: m, y: 1 - m }
  ];
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

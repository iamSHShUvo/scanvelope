import type { Raster } from './geometry';

export type FilterMode = 'original' | 'document' | 'color' | 'grayscale';

export const FILTER_LABELS: Record<FilterMode, string> = {
  document: 'Document',
  color: 'Color',
  grayscale: 'Gray',
  original: 'Original'
};

const BLOCK = 8;

/** Per-block brightest-gray estimate of the paper, smoothed: the "lighting map". */
function estimateBackground(img: Raster): { map: Float32Array; w: number; h: number } {
  const w = Math.ceil(img.width / BLOCK);
  const h = Math.ceil(img.height / BLOCK);
  const map = new Float32Array(w * h);
  const { data, width, height } = img;
  for (let by = 0; by < h; by++) {
    for (let bx = 0; bx < w; bx++) {
      let max = 0;
      const y1 = Math.min(height, (by + 1) * BLOCK);
      const x1 = Math.min(width, (bx + 1) * BLOCK);
      for (let y = by * BLOCK; y < y1; y++) {
        for (let x = bx * BLOCK; x < x1; x++) {
          const i = (y * width + x) * 4;
          const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (g > max) max = g;
        }
      }
      map[by * w + bx] = max;
    }
  }
  // Two box-blur passes (radius 2) so text blocks don't punch holes in the map.
  const tmp = new Float32Array(map.length);
  for (let pass = 0; pass < 2; pass++) {
    boxBlur(map, tmp, w, h, 2, true);
    boxBlur(tmp, map, w, h, 2, false);
  }
  return { map, w, h };
}

function boxBlur(src: Float32Array, dst: Float32Array, w: number, h: number, r: number, horizontal: boolean) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let k = -r; k <= r; k++) {
        const xx = horizontal ? x + k : x;
        const yy = horizontal ? y : y + k;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        sum += src[yy * w + xx];
        n++;
      }
      dst[y * w + x] = sum / n;
    }
  }
}

function sampleBackground(m: { map: Float32Array; w: number; h: number }, x: number, y: number): number {
  const gx = Math.min(m.w - 1, Math.max(0, (x + 0.5) / BLOCK - 0.5));
  const gy = Math.min(m.h - 1, Math.max(0, (y + 0.5) / BLOCK - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(m.w - 1, x0 + 1);
  const y1 = Math.min(m.h - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;
  const top = m.map[y0 * m.w + x0] * (1 - fx) + m.map[y0 * m.w + x1] * fx;
  const bot = m.map[y1 * m.w + x0] * (1 - fx) + m.map[y1 * m.w + x1] * fx;
  return top * (1 - fy) + bot * fy;
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Levels curve: pushes paper to pure white while keeping ink (and signatures) dark. */
const levels = (v: number, black: number, white: number) => clamp(((v - black) * 255) / (white - black));

/** Enhances a scan in place and returns it. */
export function enhance(img: Raster, mode: FilterMode): Raster {
  if (mode === 'original') return img;
  const { data, width, height } = img;

  if (mode === 'grayscale') {
    for (let i = 0; i < data.length; i += 4) {
      const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = g;
    }
    return img;
  }

  const bg = estimateBackground(img);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const k = 255 / Math.max(40, sampleBackground(bg, x, y)); // flatten uneven lighting
      if (mode === 'document') {
        const g = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * k;
        const v = levels(g, 70, 225);
        data[i] = data[i + 1] = data[i + 2] = v;
      } else {
        data[i] = levels(data[i] * k, 40, 235);
        data[i + 1] = levels(data[i + 1] * k, 40, 235);
        data[i + 2] = levels(data[i + 2] * k, 40, 235);
      }
    }
  }
  return img;
}

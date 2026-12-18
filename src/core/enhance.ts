import type { Raster } from './geometry';

export type FilterMode = 'enhanced' | 'original' | 'document' | 'color' | 'grayscale';

export const FILTER_LABELS: Record<FilterMode, string> = {
  enhanced: 'Enhanced',
  document: 'Document',
  color: 'Color',
  grayscale: 'Gray',
  original: 'Original'
};

export interface ColorAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
}

export const DEFAULT_COLOR_ADJUSTMENTS: Readonly<ColorAdjustments> = {
  brightness: 0,
  contrast: 100,
  saturation: 100
};

const BLOCK = 8;

interface BackgroundMap {
  map: Float32Array;
  w: number;
  h: number;
}

interface ColorBackgroundMap extends BackgroundMap {
  red: Float32Array;
  green: Float32Array;
  blue: Float32Array;
}

/** Per-block brightest-gray estimate of the paper, smoothed: the "lighting map". */
function estimateBackground(img: Raster): BackgroundMap;
function estimateBackground(img: Raster, includeColor: true): ColorBackgroundMap;
function estimateBackground(img: Raster, includeColor = false): BackgroundMap | ColorBackgroundMap {
  const w = Math.ceil(img.width / BLOCK);
  const h = Math.ceil(img.height / BLOCK);
  const map = new Float32Array(w * h);
  const red = includeColor ? new Float32Array(w * h) : undefined;
  const green = includeColor ? new Float32Array(w * h) : undefined;
  const blue = includeColor ? new Float32Array(w * h) : undefined;
  const { data, width, height } = img;
  for (let by = 0; by < h; by++) {
    for (let bx = 0; bx < w; bx++) {
      let max = 0;
      let paperRed = 0;
      let paperGreen = 0;
      let paperBlue = 0;
      const y1 = Math.min(height, (by + 1) * BLOCK);
      const x1 = Math.min(width, (bx + 1) * BLOCK);
      for (let y = by * BLOCK; y < y1; y++) {
        for (let x = bx * BLOCK; x < x1; x++) {
          const i = (y * width + x) * 4;
          const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (g > max) {
            max = g;
            paperRed = data[i];
            paperGreen = data[i + 1];
            paperBlue = data[i + 2];
          }
        }
      }
      const index = by * w + bx;
      map[index] = max;
      if (red && green && blue) {
        red[index] = paperRed;
        green[index] = paperGreen;
        blue[index] = paperBlue;
      }
    }
  }
  // Smooth all maps so text blocks don't punch holes in the background estimate.
  const tmp = new Float32Array(map.length);
  const channels = [map];
  if (red && green && blue) channels.push(red, green, blue);
  for (const channel of channels) {
    for (let pass = 0; pass < 2; pass++) {
      boxBlur(channel, tmp, w, h, 2, true);
      boxBlur(tmp, channel, w, h, 2, false);
    }
  }
  return red && green && blue ? { map, red, green, blue, w, h } : { map, w, h };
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

function sampleMap(map: Float32Array, w: number, h: number, x: number, y: number): number {
  const gx = Math.min(w - 1, Math.max(0, (x + 0.5) / BLOCK - 0.5));
  const gy = Math.min(h - 1, Math.max(0, (y + 0.5) / BLOCK - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = gx - x0;
  const fy = gy - y0;
  const top = map[y0 * w + x0] * (1 - fx) + map[y0 * w + x1] * fx;
  const bot = map[y1 * w + x0] * (1 - fx) + map[y1 * w + x1] * fx;
  return top * (1 - fy) + bot * fy;
}

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Levels curve: pushes paper to pure white while keeping ink (and signatures) dark. */
const levels = (v: number, black: number, white: number) => clamp(((v - black) * 255) / (white - black));

function validateColorAdjustments(adjustments: ColorAdjustments) {
  const { brightness, contrast, saturation } = adjustments;
  if (
    !Number.isFinite(brightness) || brightness < -40 || brightness > 40 ||
    !Number.isFinite(contrast) || contrast < 50 || contrast > 150 ||
    !Number.isFinite(saturation) || saturation < 0 || saturation > 200
  ) {
    throw new RangeError('Color adjustments are outside the supported ranges.');
  }
}

function applyColorAdjustments(img: Raster, adjustments: ColorAdjustments): Raster {
  const { brightness, contrast, saturation } = adjustments;
  if (brightness === 0 && contrast === 100 && saturation === 100) return img;

  const { data } = img;
  const contrastFactor = contrast / 100;
  const saturationFactor = saturation / 100;
  const offset = brightness * 2.55;
  for (let i = 0; i < data.length; i += 4) {
    const red = clamp((data[i] - 128) * contrastFactor + 128 + offset);
    const green = clamp((data[i + 1] - 128) * contrastFactor + 128 + offset);
    const blue = clamp((data[i + 2] - 128) * contrastFactor + 128 + offset);
    const gray = 0.299 * red + 0.587 * green + 0.114 * blue;
    data[i] = clamp(gray + (red - gray) * saturationFactor);
    data[i + 1] = clamp(gray + (green - gray) * saturationFactor);
    data[i + 2] = clamp(gray + (blue - gray) * saturationFactor);
  }
  return img;
}

function autoEnhance(img: Raster) {
  const bg = estimateBackground(img, true);
  const { data, width, height } = img;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const redBg = Math.max(40, sampleMap(bg.red, bg.w, bg.h, x, y));
      const greenBg = Math.max(40, sampleMap(bg.green, bg.w, bg.h, x, y));
      const blueBg = Math.max(40, sampleMap(bg.blue, bg.w, bg.h, x, y));
      const red = levels(data[i] * 255 / redBg, 24, 248);
      const green = levels(data[i + 1] * 255 / greenBg, 24, 248);
      const blue = levels(data[i + 2] * 255 / blueBg, 24, 248);
      const gray = 0.299 * red + 0.587 * green + 0.114 * blue;
      data[i] = clamp(gray + (red - gray) * 1.08);
      data[i + 1] = clamp(gray + (green - gray) * 1.08);
      data[i + 2] = clamp(gray + (blue - gray) * 1.08);
    }
  }
}

function enhanceLocal(img: Raster, mode: 'document' | 'color') {
  const bg = estimateBackground(img);
  const { data, width, height } = img;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const k = 255 / Math.max(40, sampleMap(bg.map, bg.w, bg.h, x, y));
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
}

/** Enhances a scan in place and returns it. */
export function enhance(
  img: Raster,
  mode: FilterMode,
  adjustments: ColorAdjustments = DEFAULT_COLOR_ADJUSTMENTS
): Raster {
  validateColorAdjustments(adjustments);
  const { data } = img;

  if (mode === 'grayscale') {
    for (let i = 0; i < data.length; i += 4) {
      const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = g;
    }
  } else if (mode === 'enhanced') autoEnhance(img);
  else if (mode === 'document' || mode === 'color') enhanceLocal(img, mode);
  return applyColorAdjustments(img, adjustments);
}

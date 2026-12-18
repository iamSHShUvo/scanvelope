import { describe, expect, it } from 'vitest';
import { enhance } from '../src/core/enhance';
import type { Raster } from '../src/core/geometry';

/** Paper lit with a left→right brightness gradient, with a dark ink stroke in the middle. */
function shadedPage(w = 80, h = 80): Raster {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const paper = 150 + (x / w) * 100; // 150..250
      const ink = y > 38 && y < 42 && x > 20 && x < 60;
      const v = ink ? paper * 0.2 : paper;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  return { data, width: w, height: h };
}

describe('enhance(document)', () => {
  it('flattens uneven lighting to white paper and keeps ink dark', () => {
    const img = enhance(shadedPage(), 'document');
    const px = (x: number, y: number) => img.data[(y * img.width + x) * 4];
    expect(px(5, 5)).toBeGreaterThan(245); // dim side of paper → white
    expect(px(75, 5)).toBeGreaterThan(245); // bright side → white
    expect(px(40, 40)).toBeLessThan(60); // ink stays dark
  });

  it('original mode leaves pixels untouched', () => {
    const before = shadedPage();
    const copy = Uint8ClampedArray.from(before.data);
    enhance(before, 'original');
    expect(Array.from(before.data)).toEqual(Array.from(copy));
  });

  it('auto-enhances tinted paper while retaining colored marks', () => {
    const width = 32;
    const height = 32;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const isMark = x > 12 && x < 20 && y > 12 && y < 20;
        data[i] = isMark ? 180 : 220;
        data[i + 1] = isMark ? 50 : 210;
        data[i + 2] = isMark ? 45 : 190;
        data[i + 3] = 255;
      }
    }

    const img = enhance({ data, width, height }, 'enhanced');
    const paper = (5 * width + 5) * 4;
    const mark = (16 * width + 16) * 4;
    expect(img.data[paper]).toBeGreaterThan(245);
    expect(img.data[paper + 1]).toBeGreaterThan(245);
    expect(img.data[paper + 2]).toBeGreaterThan(245);
    expect(img.data[mark]).toBeGreaterThan(img.data[mark + 1] + 100);
  });

  it('applies brightness and saturation adjustments', () => {
    const createPixel = (): Raster => ({
      data: new Uint8ClampedArray([100, 140, 180, 255]),
      width: 1,
      height: 1
    });

    const bright = enhance(createPixel(), 'original', { brightness: 10, contrast: 100, saturation: 100 });
    expect(bright.data[0]).toBeGreaterThan(100);

    const monochrome = enhance(createPixel(), 'original', { brightness: 0, contrast: 100, saturation: 0 });
    expect(monochrome.data[0]).toBe(monochrome.data[1]);
    expect(monochrome.data[1]).toBe(monochrome.data[2]);
  });

  it('rejects adjustments outside the supported slider ranges', () => {
    expect(() => enhance(shadedPage(), 'original', { brightness: 41, contrast: 100, saturation: 100 })).toThrow(
      RangeError
    );
  });
});

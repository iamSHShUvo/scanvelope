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
});

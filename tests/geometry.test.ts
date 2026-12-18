import { describe, expect, it } from 'vitest';
import { computeHomography, isValidQuad, outputSize, rotateQuadCW, warpPerspective, type Quad, type Raster } from '../src/core/geometry';

const quad = (pts: number[][]): Quad => pts.map(([x, y]) => ({ x, y })) as Quad;

function gradient(w: number, h: number): Raster {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = x * 2;
      data[i + 1] = y * 2;
      data[i + 2] = 100;
      data[i + 3] = 255;
    }
  return { data, width: w, height: h };
}

describe('homography', () => {
  it('maps source corners onto destination corners', () => {
    const from = quad([[0, 0], [99, 0], [99, 99], [0, 99]]);
    const to = quad([[10, 5], [90, 12], [95, 88], [4, 80]]);
    const h = computeHomography(from, to);
    for (let i = 0; i < 4; i++) {
      const { x, y } = from[i];
      const d = h[6] * x + h[7] * y + 1;
      expect((h[0] * x + h[1] * y + h[2]) / d).toBeCloseTo(to[i].x, 6);
      expect((h[3] * x + h[4] * y + h[5]) / d).toBeCloseTo(to[i].y, 6);
    }
  });

  it('rejects collinear corners', () => {
    const bad = quad([[0, 0], [10, 0], [20, 0], [30, 0]]);
    expect(() => computeHomography(quad([[0, 0], [1, 0], [1, 1], [0, 1]]), bad)).toThrow();
  });
});

describe('warpPerspective', () => {
  it('is an identity for the full-frame quad', () => {
    const src = gradient(50, 40);
    const q = quad([[0, 0], [49, 0], [49, 39], [0, 39]]);
    const out = warpPerspective(src, q, 50, 40);
    expect(Array.from(out.data)).toEqual(Array.from(src.data));
  });

  it('crops a sub-region', () => {
    const src = gradient(100, 100);
    const q = quad([[20, 30], [60, 30], [60, 70], [20, 70]]);
    const out = warpPerspective(src, q, 41, 41);
    expect(out.data[0]).toBe(40); // R at src x=20
    expect(out.data[1]).toBe(60); // G at src y=30
  });
});

describe('quad helpers', () => {
  it('computes and caps output size', () => {
    const q = quad([[0, 0], [4000, 0], [4000, 3000], [0, 3000]]);
    expect(outputSize(q, 2000)).toEqual({ width: 2000, height: 1500 });
  });

  it('detects crossed quads', () => {
    expect(isValidQuad(quad([[0, 0], [1, 0], [1, 1], [0, 1]]))).toBe(true);
    expect(isValidQuad(quad([[0, 0], [1, 1], [1, 0], [0, 1]]))).toBe(false);
  });

  it('rotating four times returns the original quad', () => {
    const q = quad([[0.1, 0.1], [0.9, 0.15], [0.85, 0.9], [0.05, 0.8]]);
    let r = q;
    for (let i = 0; i < 4; i++) r = rotateQuadCW(r);
    r.forEach((p, i) => {
      expect(p.x).toBeCloseTo(q[i].x, 9);
      expect(p.y).toBeCloseTo(q[i].y, 9);
    });
  });
});

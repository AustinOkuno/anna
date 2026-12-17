import { describe, expect, it } from 'vitest';
import { contentBox, unionBox } from '../../src/core/crop';

function img(w: number, h: number, dark: [number, number][]): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (const [x, y] of dark) d.set([0, 0, 0, 255], (y * w + x) * 4);
  return d;
}

describe('contentBox', () => {
  it('finds the box around dark pixels without padding', () => {
    expect(contentBox(img(100, 100, [[20, 30], [70, 80]]), 100, 100, 230, 0)).toEqual({ x: 20, y: 30, w: 51, h: 51 });
  });
  it('pads and clamps to the page', () => {
    expect(contentBox(img(100, 100, [[0, 0], [99, 99]]), 100, 100, 230, 0.05)).toEqual({ x: 0, y: 0, w: 100, h: 100 });
  });
  it('returns the full page when blank', () => {
    expect(contentBox(img(10, 20, []), 10, 20)).toEqual({ x: 0, y: 0, w: 10, h: 20 });
  });
  it('unions boxes', () => {
    expect(unionBox([{ x: 10, y: 10, w: 10, h: 10 }, { x: 5, y: 15, w: 10, h: 20 }])).toEqual({ x: 5, y: 10, w: 15, h: 25 });
    expect(unionBox([])).toBeUndefined();
  });
});

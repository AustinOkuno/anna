/** Find the content box of a rendered page so blank margins can be cropped. */
export interface Box { x: number; y: number; w: number; h: number }

/**
 * Scan RGBA pixels for anything darker than `threshold` (0-255 luminance).
 * Returns a box padded by `pad` fraction of the page, or the full page if blank.
 */
export function contentBox(data: Uint8ClampedArray, width: number, height: number, threshold = 230, pad = 0.02): Box {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (data[i + 3] > 0 && lum < threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w: width, h: height };
  const px = Math.round(width * pad), py = Math.round(height * pad);
  const x = Math.max(0, x0 - px), y = Math.max(0, y0 - py);
  return { x, y, w: Math.min(width, x1 + px + 1) - x, h: Math.min(height, y1 + py + 1) - y };
}

/** Union of boxes: crop consistently across pages so text doesn't jump. */
export function unionBox(boxes: Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  const r = Math.max(...boxes.map((b) => b.x + b.w)), btm = Math.max(...boxes.map((b) => b.y + b.h));
  return { x, y, w: r - x, h: btm - y };
}

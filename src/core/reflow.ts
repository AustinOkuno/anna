/**
 * Reflow: turn positioned PDF text into e-book blocks (headings + paragraphs).
 * Pure and DOM-free so it can be unit tested. Coordinates follow PDF: y grows upward.
 */
export interface TextItem { str: string; x: number; y: number; w: number; h: number }
export interface PageText { pageIndex: number; width: number; height: number; items: TextItem[] }
export interface Line { text: string; x: number; y: number; size: number; right: number; page: number; col: number }
export interface Block { type: 'heading' | 'paragraph'; text: string; page: number }

const TERMINAL = /[.!?:;…"”’)\]]$/;
const PAGE_NUMBER = /^(page\s+)?([0-9]+|[ivxlcdm]+)$/i;

/**
 * Find a vertical gutter in the middle band of the page that body text never crosses.
 * Returns its x, or undefined for single-column pages.
 */
function findGutter(items: TextItem[], width: number): number | undefined {
  const lo = Math.floor(width * 0.3), hi = Math.ceil(width * 0.7);
  const cover = new Array<number>(hi - lo).fill(0);
  for (const it of items) for (let x = Math.max(lo, Math.floor(it.x)); x < Math.min(hi, Math.ceil(it.x + it.w)); x++) cover[x - lo]++;
  const allowed = Math.max(2, items.length * 0.15); // titles and figures may cross
  let best: [number, number] | undefined, start = -1;
  for (let i = 0; i <= cover.length; i++) {
    if (i < cover.length && cover[i] <= allowed) { if (start < 0) start = i; continue; }
    if (start >= 0 && (!best || i - start > best[1] - best[0])) best = [start, i];
    start = -1;
  }
  if (!best || best[1] - best[0] < 8) return undefined;
  const g = lo + (best[0] + best[1]) / 2;
  // Real columns have substantial text on both sides.
  const left = items.filter((i) => i.x + i.w <= g).length, right = items.filter((i) => i.x >= g).length;
  return left >= 3 && right >= 3 && Math.min(left, right) >= 0.2 * items.length ? g : undefined;
}

/** Cluster items that share a baseline into rows, top to bottom; items in a row sorted by x. */
function clusterRows(items: TextItem[]): TextItem[][] {
  const rows: TextItem[][] = [];
  for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.find((r) => Math.abs(r[0].y - it.y) < Math.max(r[0].h, it.h) * 0.5);
    if (row) row.push(it);
    else rows.push([it]);
  }
  for (const r of rows) r.sort((a, b) => a.x - b.x);
  return rows;
}

/** A row spans the gutter if an item crosses it, or two items meet across it with only a word gap. */
function spansGutter(row: TextItem[], g: number): boolean {
  return row.some((it, i) => {
    if (it.x < g && it.x + it.w > g) return true;
    const next = row[i + 1];
    return !!next && it.x + it.w <= g && next.x >= g && next.x - (it.x + it.w) < Math.max(it.h, next.h);
  });
}

/** Split a page's items into reading-order groups: [spanning-above, left, right, spanning-below]. */
export function splitColumns(items: TextItem[], width: number): TextItem[][] {
  const live = items.filter((i) => i.str.trim() !== '');
  const g = findGutter(live, width);
  if (g === undefined) return [live];
  const rows = clusterRows(live);
  const span = rows.filter((r) => spansGutter(r, g)).flat();
  const cols = rows.filter((r) => !spansGutter(r, g)).flat();
  const left = cols.filter((i) => i.x < g), right = cols.filter((i) => i.x >= g);
  const colTop = Math.max(...cols.map((i) => i.y));
  return [span.filter((i) => i.y > colTop), left, right, span.filter((i) => i.y <= colTop)].filter((x) => x.length);
}

/** Group text items that share a baseline into lines, top to bottom, column by column. */
export function groupLines(p: PageText): Line[] {
  return splitColumns(p.items, p.width).flatMap((group, col) => rowsToLines(group, p.pageIndex, col));
}

function rowsToLines(group: TextItem[], page: number, col: number): Line[] {
  const rows = clusterRows(group);
  return rows.map((row) => {
    let text = '';
    let prevEnd = -Infinity;
    for (const it of row) {
      const gap = it.x - prevEnd;
      if (text && !/\s$/.test(text) && !/^\s/.test(it.str) && gap > it.h * 0.15) text += ' ';
      text += it.str;
      prevEnd = it.x + it.w;
    }
    const last = row[row.length - 1];
    return {
      text: text.replace(/\s+/g, ' ').trim(),
      x: row[0].x,
      y: row[0].y,
      size: Math.max(...row.map((i) => i.h)),
      right: last.x + last.w,
      page,
      col,
    };
  });
}

/** Join wrapped lines into one string, undoing end-of-line hyphenation. */
export function joinLines(lines: string[]): string {
  let out = '';
  for (const raw of lines) {
    const line = raw.trim();
    if (!out) out = line;
    else if (/[a-z]-$/i.test(out) && /^[a-z]/.test(line)) out = out.slice(0, -1) + line;
    else if (/[a-z]-$/i.test(out)) out += line;
    else out += ' ' + line;
  }
  return out.replace(/\s+/g, ' ');
}

const normalizeForRepeat = (s: string) => s.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();

/** Lines in the top/bottom 12% of a page that repeat on many pages, or are bare page numbers. */
function furnitureFilter(pages: Line[][], heights: number[]): (l: Line) => boolean {
  const inMargin = (l: Line) => l.y > heights[l.page] * 0.88 || l.y < heights[l.page] * 0.12;
  const counts = new Map<string, number>();
  for (const lines of pages) {
    const seen = new Set(lines.filter(inMargin).map((l) => normalizeForRepeat(l.text)));
    for (const k of seen) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const minRepeats = Math.max(2, Math.ceil(pages.filter((l) => l.length).length * 0.3));
  return (l) => inMargin(l) && (PAGE_NUMBER.test(l.text) || (counts.get(normalizeForRepeat(l.text)) ?? 0) >= minRepeats);
}

/** The most common size weighted by characters: the body text size. */
function bodySize(lines: Line[]): number {
  const weight = new Map<number, number>();
  for (const l of lines) {
    const k = Math.round(l.size * 2) / 2;
    weight.set(k, (weight.get(k) ?? 0) + l.text.length);
  }
  let best = 0, bestW = -1;
  for (const [k, w] of weight) if (w > bestW) [best, bestW] = [k, w];
  return best;
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/**
 * Left and right text edges per page column. Measured per page so mirrored book margins
 * (odd/even pages) don't look like indentation; sparse pages borrow from same-parity pages.
 */
function textEdges(lines: Line[]) {
  const groups = new Map<string, Line[]>();
  for (const l of lines) {
    const k = `${l.page}:${l.col}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(l);
  }
  const edges = new Map<string, { left: number; right: number }>();
  const byParity = new Map<string, { left: number[]; right: number[] }>();
  for (const [k, ls] of groups) {
    if (ls.length < 4) continue;
    const e = { left: Math.min(...ls.map((l) => l.x)), right: Math.max(...ls.map((l) => l.right)) };
    edges.set(k, e);
    const pk = `${ls[0].page % 2}:${ls[0].col}`;
    if (!byParity.has(pk)) byParity.set(pk, { left: [], right: [] });
    byParity.get(pk)!.left.push(e.left);
    byParity.get(pk)!.right.push(e.right);
  }
  const lookup = (l: Line) => {
    const own = edges.get(`${l.page}:${l.col}`);
    if (own) return own;
    const par = byParity.get(`${l.page % 2}:${l.col}`);
    if (par) return { left: median(par.left), right: median(par.right) };
    const ls = groups.get(`${l.page}:${l.col}`) ?? [l];
    return { left: Math.min(...ls.map((x) => x.x)), right: Math.max(...ls.map((x) => x.right)) };
  };
  return { left: (l: Line) => lookup(l).left, right: (l: Line) => lookup(l).right };
}

export function reflow(pages: PageText[]): Block[] {
  const heights: number[] = [];
  for (const p of pages) heights[p.pageIndex] = p.height;
  const perPage = pages.map(groupLines);
  const isFurniture = furnitureFilter(perPage, heights);
  const lines = perPage.flat().filter((l) => !isFurniture(l));
  if (!lines.length) return [];

  const body = bodySize(lines);
  const bodyLines = lines.filter((l) => Math.abs(l.size - body) < 0.5);
  const { left, right } = textEdges(bodyLines);
  const gaps: number[] = [];
  for (let i = 1; i < bodyLines.length; i++) {
    const a = bodyLines[i - 1], b = bodyLines[i];
    if (a.page === b.page) gaps.push(a.y - b.y);
  }
  const lineGap = median(gaps) || body * 1.4;

  const blocks: Block[] = [];
  let cur: Line[] = [];
  const flush = () => {
    if (cur.length) blocks.push({ type: 'paragraph', text: joinLines(cur.map((l) => l.text)), page: cur[0].page });
    cur = [];
  };

  let prev: Line | undefined;
  for (const l of lines) {
    if (l.size >= body * 1.25 && l.text.length < 120) {
      flush();
      const last = blocks[blocks.length - 1];
      // A heading that wraps onto a second line joins the previous heading line.
      if (last?.type === 'heading' && prev && prev.size >= body * 1.25 && prev.page === l.page) last.text += ' ' + l.text;
      else blocks.push({ type: 'heading', text: l.text, page: l.page });
      prev = l;
      continue;
    }
    if (prev && cur.length) {
      const indented = l.x > left(l) + body * 0.8;
      const sameFlow = prev.page === l.page && prev.col === l.col; // else a page or column break
      const bigGap = sameFlow && prev.y - l.y > lineGap * 1.5;
      const prevShort = sameFlow && prev.right < right(prev) - body * 3 && TERMINAL.test(prev.text);
      const breakEnd = !sameFlow && TERMINAL.test(prev.text) && indented;
      if ((sameFlow && indented) || bigGap || prevShort || breakEnd) flush();
    }
    cur.push(l);
    prev = l;
  }
  flush();
  return blocks;
}

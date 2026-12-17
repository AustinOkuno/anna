/**
 * Reflow: turn positioned PDF text into e-book blocks (headings + paragraphs).
 * Pure and DOM-free so it can be unit tested. Coordinates follow PDF: y grows upward.
 */
export interface TextItem { str: string; x: number; y: number; w: number; h: number }
export interface PageText { pageIndex: number; width: number; height: number; items: TextItem[] }
export interface Line { text: string; x: number; y: number; size: number; right: number; page: number }
export interface Block { type: 'heading' | 'paragraph'; text: string; page: number }

const TERMINAL = /[.!?:;…"”’)\]]$/;
const PAGE_NUMBER = /^(page\s+)?([0-9]+|[ivxlcdm]+)$/i;

/** Group text items that share a baseline into lines, top to bottom. */
export function groupLines(p: PageText): Line[] {
  const items = p.items.filter((i) => i.str.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: TextItem[][] = [];
  for (const it of items) {
    const row = rows.find((r) => Math.abs(r[0].y - it.y) < Math.max(r[0].h, it.h) * 0.5);
    if (row) row.push(it);
    else rows.push([it]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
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
      page: p.pageIndex,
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

export function reflow(pages: PageText[]): Block[] {
  const heights: number[] = [];
  for (const p of pages) heights[p.pageIndex] = p.height;
  const perPage = pages.map(groupLines);
  const isFurniture = furnitureFilter(perPage, heights);
  const lines = perPage.flat().filter((l) => !isFurniture(l));
  if (!lines.length) return [];

  const body = bodySize(lines);
  const bodyLines = lines.filter((l) => Math.abs(l.size - body) < 0.5);
  const left = median(bodyLines.map((l) => l.x));
  const right = Math.max(...bodyLines.map((l) => l.right));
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
      const indented = l.x > left + body * 0.8;
      const samePage = prev.page === l.page;
      const bigGap = samePage && prev.y - l.y > lineGap * 1.5;
      const prevShort = prev.right < right - body * 3 && TERMINAL.test(prev.text);
      const pageBreakEnd = !samePage && TERMINAL.test(prev.text) && indented;
      if (indented || bigGap || prevShort || pageBreakEnd) flush();
    }
    cur.push(l);
    prev = l;
  }
  flush();
  return blocks;
}

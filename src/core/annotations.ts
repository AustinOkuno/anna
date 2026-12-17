/** Highlight rendering helpers and Markdown export. */
import type { Book, Highlight } from './library';

export interface Segment { text: string; highlight?: string }

/** Split a block's text into plain and highlighted segments (overlaps are merged left to right). */
export function segments(text: string, highlights: Pick<Highlight, 'id' | 'start' | 'end'>[]): Segment[] {
  const hs = highlights
    .map((h) => ({ ...h, start: Math.max(0, h.start), end: Math.min(text.length, h.end) }))
    .filter((h) => h.end > h.start)
    .sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let pos = 0;
  for (const h of hs) {
    const s = Math.max(h.start, pos);
    if (s >= h.end) continue;
    if (s > pos) out.push({ text: text.slice(pos, s) });
    out.push({ text: text.slice(s, h.end), highlight: h.id });
    pos = h.end;
  }
  if (pos < text.length || !out.length) out.push({ text: text.slice(pos) });
  return out;
}

export function toMarkdown(book: Pick<Book, 'title' | 'bookmarks' | 'highlights'>, pageLabel: (p: number) => string = (p) => String(p + 1)): string {
  const lines = [`# ${book.title}`, ''];
  const hs = [...book.highlights].sort((a, b) => a.block - b.block || a.start - b.start);
  if (hs.length) {
    lines.push('## Highlights', '');
    for (const h of hs) {
      lines.push(`> ${h.text.replace(/\n/g, ' ')}`, '', `— page ${pageLabel(h.page)}`, '');
      if (h.note.trim()) lines.push(`**Note:** ${h.note.trim()}`, '');
    }
  }
  if (book.bookmarks.length) {
    lines.push('## Bookmarks', '');
    for (const b of book.bookmarks) lines.push(`- Page ${pageLabel(b.page)}${b.label ? `: ${b.label}` : ''}`);
    lines.push('');
  }
  if (!hs.length && !book.bookmarks.length) lines.push('_No highlights or bookmarks yet._', '');
  return lines.join('\n');
}

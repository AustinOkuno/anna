/** Case- and accent-insensitive full-text search over page texts. */
export interface Hit { page: number; index: number; snippet: string }

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function search(pages: string[], query: string, limit = 500): Hit[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const hits: Hit[] = [];
  pages.forEach((text, page) => {
    // NFD folding can change length; search the folded text and cut snippets from it.
    const t = fold(text);
    for (let i = t.indexOf(q); i !== -1 && hits.length < limit; i = t.indexOf(q, i + q.length)) {
      const a = Math.max(0, i - 40), b = Math.min(t.length, i + q.length + 40);
      hits.push({ page, index: i, snippet: (a ? '…' : '') + text.normalize('NFD').replace(/\p{M}/gu, '').slice(a, b).replace(/\s+/g, ' ') + (b < t.length ? '…' : '') });
    }
  });
  return hits;
}

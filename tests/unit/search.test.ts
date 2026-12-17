import { describe, expect, it } from 'vitest';
import { search } from '../../src/core/search';

describe('search', () => {
  const pages = ['Alpha beta', 'The Café opened. café again', 'nothing'];
  it('finds case- and accent-insensitive matches with page numbers', () => {
    const hits = search(pages, 'CAFE');
    expect(hits.map((h) => h.page)).toEqual([1, 1]);
    expect(hits[0].snippet).toContain('Cafe opened');
  });
  it('ignores one-letter queries', () => expect(search(pages, 'a')).toEqual([]));
  it('respects the limit', () => expect(search(['aa aa aa aa'], 'aa', 2)).toHaveLength(2));
});

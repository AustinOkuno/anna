import { describe, expect, it } from 'vitest';
import { segments, toMarkdown } from '../../src/core/annotations';

describe('segments', () => {
  it('returns one plain segment with no highlights', () => {
    expect(segments('hello', [])).toEqual([{ text: 'hello' }]);
  });
  it('splits around highlights and merges overlaps', () => {
    const s = segments('abcdefghij', [{ id: 'b', start: 5, end: 8 }, { id: 'a', start: 1, end: 6 }]);
    expect(s).toEqual([{ text: 'a' }, { text: 'bcdef', highlight: 'a' }, { text: 'gh', highlight: 'b' }, { text: 'ij' }]);
    expect(s.map((x) => x.text).join('')).toBe('abcdefghij');
  });
  it('clamps out-of-range highlights', () => {
    expect(segments('abc', [{ id: 'x', start: 2, end: 99 }])).toEqual([{ text: 'ab' }, { text: 'c', highlight: 'x' }]);
  });
});

describe('toMarkdown', () => {
  it('exports highlights with notes and bookmarks', () => {
    const md = toMarkdown({
      title: 'Moby',
      highlights: [{ id: '1', block: 3, start: 0, end: 4, text: 'Call me', note: 'opening', page: 0, created: 0 }],
      bookmarks: [{ id: 'b', page: 9, label: 'storm', created: 0 }],
    });
    expect(md).toContain('# Moby');
    expect(md).toContain('> Call me');
    expect(md).toContain('— page 1');
    expect(md).toContain('**Note:** opening');
    expect(md).toContain('- Page 10: storm');
  });
  it('says when empty', () => expect(toMarkdown({ title: 'x', highlights: [], bookmarks: [] })).toContain('No highlights'));
});

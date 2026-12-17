import { describe, expect, it } from 'vitest';
import { groupLines, joinLines, reflow, splitColumns, type PageText, type TextItem } from '../../src/core/reflow';

const H = 800;
/** Build a page from [text, x, y, size] tuples (y measured from the bottom, like PDF). */
function page(pageIndex: number, rows: [string, number, number, number?][]): PageText {
  const items: TextItem[] = rows.map(([str, x, y, h = 11]) => ({ str, x, y, w: str.length * h * 0.5, h }));
  return { pageIndex, width: 600, height: H, items };
}

describe('groupLines', () => {
  it('merges items on the same baseline in x order', () => {
    const lines = groupLines(page(0, [['world', 160, 600], ['Hello', 100, 600.5], ['Next', 100, 584]]));
    expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next']);
  });
});

describe('joinLines', () => {
  it('removes soft hyphens before a lowercase continuation', () => {
    expect(joinLines(['the ligh-', 'thouse stood'])).toBe('the lighthouse stood');
  });
  it('keeps real hyphenated compounds', () => {
    expect(joinLines(['a well-', 'Known fact'])).toBe('a well-Known fact');
  });
  it('joins with single spaces', () => {
    expect(joinLines(['one  ', 'two'])).toBe('one two');
  });
});

describe('reflow', () => {
  const header = (_i: number): [string, number, number, number] => ["THE KEEPER'S NOTEBOOK", 250, 730, 9];
  const folio = (n: number): [string, number, number, number] => [String(n), 300, 60, 9];
  const pages = [
    page(0, [header(0), ['Chapter One', 144, 650, 20], ['   The keeper climbed the ligh-', 162, 610], ['thouse every night.', 144, 594], ['He wrote it all down in a', 162, 570], ['book that never', 144, 554], folio(1)]),
    page(1, [header(1), ['ended. Then morning came.', 144, 650], ['Chapter Two', 144, 600, 20], ['A storm arrived.', 162, 560], folio(2)]),
    page(2, [header(2), ['Quiet returned.', 162, 650], folio(3)]),
  ];
  const blocks = reflow(pages);

  it('drops repeated running headers and page numbers', () => {
    const all = blocks.map((b) => b.text).join('\n');
    expect(all).not.toContain('NOTEBOOK');
    expect(all).not.toMatch(/^\d+$/m);
  });
  it('detects headings by font size', () => {
    expect(blocks.filter((b) => b.type === 'heading').map((b) => b.text)).toEqual(['Chapter One', 'Chapter Two']);
  });
  it('builds paragraphs, de-hyphenates, and continues across pages', () => {
    const paras = blocks.filter((b) => b.type === 'paragraph').map((b) => b.text);
    expect(paras).toEqual([
      'The keeper climbed the lighthouse every night.',
      'He wrote it all down in a book that never ended. Then morning came.',
      'A storm arrived.',
      'Quiet returned.',
    ]);
  });
  it('records the source page of each block', () => {
    expect(blocks.map((b) => b.page)).toEqual([0, 0, 0, 1, 1, 2]);
  });
  it('returns nothing for image-only pages', () => {
    expect(reflow([page(0, []), page(1, [])])).toEqual([]);
  });
});

describe('two-column pages', () => {
  // Title spans both columns; body is two columns of 4 lines each, gutter around x=300.
  const rows: [string, number, number, number?][] = [['A Paper About Columns', 150, 740, 20]];
  for (let i = 0; i < 4; i++) {
    rows.push([`left line ${i} reads on and on and`, 60, 680 - i * 14]);
    rows.push([`right line ${i} reads on and on and`, i === 0 ? 338 : 320, 680 - i * 14]); // new paragraph: indented
  }
  rows.push(['the left column ends here.', 60, 624]);
  rows.push(['the right column ends here.', 320, 624]);
  const p = page(0, rows);

  it('finds the gutter and orders spanning title, left column, right column', () => {
    const groups = splitColumns(p.items, p.width);
    expect(groups.map((g) => g[0].str)).toEqual(['A Paper About Columns', 'left line 0 reads on and on and', 'right line 0 reads on and on and']);
  });
  it('reads the left column fully before the right one', () => {
    const paras = reflow([p]).filter((b) => b.type === 'paragraph').map((b) => b.text);
    expect(paras).toEqual([
      'left line 0 reads on and on and left line 1 reads on and on and left line 2 reads on and on and left line 3 reads on and on and the left column ends here.',
      'right line 0 reads on and on and right line 1 reads on and on and right line 2 reads on and on and right line 3 reads on and on and the right column ends here.',
    ]);
  });
  it('leaves single-column pages alone', () => {
    expect(splitColumns(page(0, [['one line of text across', 100, 500], ['another line here', 100, 486]]).items, 600)).toHaveLength(1);
  });
});

describe('mirrored margins', () => {
  // Odd and even pages have different left margins; neither should look indented.
  const body = (pi: number, x: number) => page(pi, [
    ['First line of a paragraph that wraps', x + 18, 600], ['onto a second line and a', x, 584], ['third line', x, 568],
    ['continues on and on to the very edge, then stops.', x, 552], ['Another paragraph starts', x + 18, 536], ['and ends.', x, 520],
  ]);
  it('measures indentation per page', () => {
    const paras = reflow([body(0, 72), body(1, 72), body(2, 72), body(3, 108)]).map((b) => b.text);
    expect(paras).toHaveLength(8);
    expect(paras[7]).toBe('Another paragraph starts and ends.');
  });
});

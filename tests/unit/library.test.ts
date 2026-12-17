import { describe, expect, it } from 'vitest';
import { bookId, openBook, recentBooks, removeBook, titleFromPath, toggleBookmark, updateBook } from '../../src/core/library';

describe('library', () => {
  it('derives stable ids and readable titles', () => {
    expect(bookId('/a/b.pdf')).toBe(bookId('/a/b.pdf'));
    expect(bookId('/a/b.pdf')).not.toBe(bookId('/a/c.pdf'));
    expect(titleFromPath('C:\\books\\War_and_Peace.PDF')).toBe('War and Peace');
  });
  it('adds a new book then resumes its saved position', () => {
    let { lib, book } = openBook({}, '/x/book.pdf', { title: 'Book', pageCount: 10 }, 1);
    expect(book.page).toBe(0);
    lib = updateBook(lib, book.id, { page: 7, view: 'book', block: 12 });
    const again = openBook(lib, '/x/book.pdf', { pageCount: 10 }, 2).book;
    expect([again.page, again.view, again.block, again.title, again.lastOpened]).toEqual([7, 'book', 12, 'Book', 2]);
  });
  it('clamps a stale position if the file shrank', () => {
    let { lib, book } = openBook({}, '/b.pdf', { pageCount: 10 });
    lib = updateBook(lib, book.id, { page: 9 });
    expect(openBook(lib, '/b.pdf', { pageCount: 3 }).book.page).toBe(2);
  });
  it('sorts by most recent and removes', () => {
    let lib = openBook({}, '/1.pdf', { pageCount: 1 }, 1).lib;
    lib = openBook(lib, '/2.pdf', { pageCount: 1 }, 5).lib;
    expect(recentBooks(lib).map((b) => b.path)).toEqual(['/2.pdf', '/1.pdf']);
    lib = removeBook(lib, bookId('/2.pdf'));
    expect(recentBooks(lib).map((b) => b.path)).toEqual(['/1.pdf']);
  });
  it('toggles bookmarks sorted by page', () => {
    let l = toggleBookmark([], 5, 'p6');
    l = toggleBookmark(l, 2, 'p3');
    expect(l.map((b) => b.page)).toEqual([2, 5]);
    expect(toggleBookmark(l, 5, '').map((b) => b.page)).toEqual([2]);
  });
});

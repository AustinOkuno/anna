/** The library: every book anna has opened, with position and annotations. */
import type { Settings, ViewMode } from './settings';

/** Page-view layout remembered per book (a scanned book may need cropping, a novel not). */
export type Layout = Pick<Settings, 'fit' | 'zoom' | 'spread' | 'crop'>;

export interface Highlight { id: string; block: number; start: number; end: number; text: string; note: string; page: number; created: number }
export interface Bookmark { id: string; page: number; label: string; created: number }

export interface Book {
  id: string;
  path: string;
  title: string;
  pageCount: number;
  page: number;      // last page (0-based) in page view
  block: number;     // last block index in book view
  view: ViewMode;
  lastOpened: number;
  cover?: string;    // small JPEG data URL of page 1
  layout?: Layout;
  bookmarks: Bookmark[];
  highlights: Highlight[];
}

export type Library = Record<string, Book>;

/** Stable id from path; good enough for a personal library. */
export function bookId(path: string): string {
  let h = 2166136261;
  for (let i = 0; i < path.length; i++) h = Math.imul(h ^ path.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export function titleFromPath(path: string): string {
  const base = path.split(/[\\/]/).pop() ?? path;
  return base.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim() || 'Untitled';
}

export function openBook(lib: Library, path: string, info: { title?: string; pageCount: number }, now = Date.now()): { lib: Library; book: Book } {
  const id = bookId(path);
  const prev = lib[id];
  const book: Book = prev
    ? { ...prev, pageCount: info.pageCount, page: Math.min(prev.page, Math.max(info.pageCount - 1, 0)), lastOpened: now }
    : {
        id, path, title: info.title?.trim() || titleFromPath(path), pageCount: info.pageCount,
        page: 0, block: 0, view: 'page', lastOpened: now, bookmarks: [], highlights: [],
      };
  return { lib: { ...lib, [id]: book }, book };
}

export function updateBook(lib: Library, id: string, patch: Partial<Book>): Library {
  const b = lib[id];
  return b ? { ...lib, [id]: { ...b, ...patch, id } } : lib;
}

export function removeBook(lib: Library, id: string): Library {
  const { [id]: _gone, ...rest } = lib;
  return rest;
}

export function recentBooks(lib: Library): Book[] {
  return Object.values(lib).sort((a, b) => b.lastOpened - a.lastOpened);
}

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Toggle a bookmark on a page; returns the new list. */
export function toggleBookmark(list: Bookmark[], page: number, label: string): Bookmark[] {
  return list.some((b) => b.page === page)
    ? list.filter((b) => b.page !== page)
    : [...list, { id: newId(), page, label, created: Date.now() }].sort((a, b) => a.page - b.page);
}

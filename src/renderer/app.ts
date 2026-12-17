/** anna renderer: wires the library, page view, book view, sidebar and shortcuts together. */
import { toMarkdown } from '../core/annotations';
import { KEYMAP, actionFor, type Action } from '../core/keys';
import {
  newId, openBook, recentBooks, removeBook, toggleBookmark, updateBook,
  type Book, type Highlight, type Library,
} from '../core/library';
import { countWords, formatDuration, minutesLeft, percent, updateWpm } from '../core/progress';
import { reflow, type Block, type PageText } from '../core/reflow';
import { fold, search } from '../core/search';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings, type Theme } from '../core/settings';
import { BookView } from './bookView';
import { PageView } from './pageView';
import { ReadAloud } from './readAloud';
import { coverDataUrl, docTitle, loadPdf, outline, pageLabels, pageText, type Doc, type TocEntry } from './pdf';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const THEMES: Theme[] = ['light', 'sepia', 'dark', 'black'];

/** Everything about the open book. Replaced wholesale on each open. */
interface Session {
  doc: Doc;
  book: Book;
  toc: TocEntry[];
  labels: string[] | null;
  pageView: PageView;
  bookView?: BookView;
  words: number[];        // words per page, filled during extraction
  pageStrings: string[];  // plain text per page, for search
  blocks?: Block[];
  aloud?: ReadAloud;
  extracted: number;      // pages extracted so far
  page: number;           // reading page (source PDF page) in either view
  enteredPage: number;    // time we arrived on `page`, for reading-speed tracking
}

let settings: Settings = DEFAULT_SETTINGS;
let library: Library = {};
let s: Session | undefined;
let saveTimer: number | undefined;
let openSeq = 0;

// ---------- persistence ----------

function persist() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void window.anna.saveStore({ settings, library }), 300);
}

function setBook(patch: Partial<Book>) {
  if (!s || !library[s.book.id]) return; // removed from the library while open
  library = updateBook(library, s.book.id, patch);
  s.book = library[s.book.id];
  persist();
}

function setSettings(patch: Partial<Settings>) {
  settings = sanitizeSettings({ ...settings, ...patch });
  persist();
  applyChrome();
}

// ---------- helpers ----------

const label = (p: number) => s?.labels?.[p] || String(p + 1);

function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(Number(t.dataset.timer));
  t.dataset.timer = String(window.setTimeout(() => (t.hidden = true), 2600));
}

function chapterAt(page: number): { entry?: TocEntry; end: number } {
  const top = (s?.toc ?? []).filter((t) => t.page >= 0 && t.depth === 0);
  let entry: TocEntry | undefined;
  let end = s?.doc.numPages ?? 0;
  for (const t of top) {
    if (t.page <= page) entry = t;
    else { end = t.page; break; }
  }
  return { entry, end };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

// ---------- chrome (toolbar, theme, status) ----------

function applyChrome() {
  const body = document.body;
  body.className = body.className.replace(/\btheme-\w+/g, '').trim();
  body.classList.add(`theme-${settings.theme}`);
  body.classList.toggle('reading', !!s && !!$('library-view').hidden);
  body.classList.toggle('view-book', settings.view === 'book');
  body.classList.toggle('view-page', settings.view === 'page');
  $('btn-view-page').classList.toggle('active', settings.view === 'page');
  $('btn-view-book').classList.toggle('active', settings.view === 'book');
  $('btn-spread').setAttribute('aria-pressed', String(settings.spread));
  $('btn-crop').setAttribute('aria-pressed', String(settings.crop));
  $('btn-ruler').setAttribute('aria-pressed', String(settings.ruler));
  $('btn-aloud').setAttribute('aria-pressed', String(!!s?.aloud?.active));
  $('btn-fit-width').setAttribute('aria-pressed', String(settings.fit === 'width'));
  $('btn-fit-page').setAttribute('aria-pressed', String(settings.fit === 'page'));
  $('btn-theme').title = `Theme: ${settings.theme} (N)`;
  $('btn-library').textContent = s && !$('library-view').hidden ? 'Back to book' : 'Library';
  const ex = s && s.extracted < s.doc.numPages ? ` ${Math.round((s.extracted / s.doc.numPages) * 100)}%` : '';
  $('btn-view-book').textContent = `Book${ex}`;
  if (s) $('zoom-label').textContent = `${Math.round(s.pageView.scaleValue * 100)}%`;
  $<HTMLSelectElement>('opt-font').value = settings.font;
  $<HTMLInputElement>('opt-size').value = String(settings.fontSize);
  $<HTMLInputElement>('opt-leading').value = String(settings.lineHeight);
  $<HTMLInputElement>('opt-measure').value = String(settings.measure);
  $<HTMLInputElement>('opt-justify').checked = settings.justify;
  updateStatus();
}

let bookScreen = { screen: 0, screens: 1 };

function updateStatus() {
  if (!s) return;
  const n = s.doc.numPages;
  const { entry, end } = chapterAt(s.page);
  $('status-left').textContent = entry?.title ?? s.book.title;
  let pct = percent(s.page, n);
  const parts: string[] = [];
  if (settings.view === 'book' && s.bookView) {
    pct = bookScreen.screens > 1 ? Math.round((bookScreen.screen / (bookScreen.screens - 1)) * 100) : 100;
    parts.push(`Screen ${bookScreen.screen + 1} of ${bookScreen.screens}`, `p. ${label(s.page)}`);
  } else parts.push(`Page ${label(s.page)} of ${s.labels?.[n - 1] ?? n}`);
  parts.push(`${pct}%`);
  if (s.extracted >= n) {
    const left = s.words.slice(s.page, end).reduce((a, b) => a + b, 0);
    parts.push(formatDuration(minutesLeft(left, settings.wpm)) + (entry ? ' in chapter' : ''));
  }
  $('status-right').textContent = parts.join(' · ');
  $('progress-fill').style.width = `${pct}%`;
  $('btn-bookmark').classList.toggle('on', s.book.bookmarks.some((b) => b.page === s!.page));
  for (const item of document.querySelectorAll<HTMLElement>('.toc-item')) item.classList.toggle('current', item.dataset.title === entry?.title && Number(item.dataset.page) === entry?.page);
}

/** Called by both views when the reading page changes. */
function onReadingPage(page: number) {
  if (!s) return;
  const now = performance.now();
  if (page === s.page + 1) settings = { ...settings, wpm: updateWpm(settings.wpm, s.words[s.page] ?? 0, (now - s.enteredPage) / 1000) };
  if (page !== s.page) s.enteredPage = now;
  s.page = page;
  setBook({ page });
  updateStatus();
}

// ---------- library ----------

function showLibrary() {
  $('library-view').hidden = false;
  $('page-view').hidden = true;
  $('book-view').hidden = true;
  $('sidebar').hidden = true;
  $('title').textContent = 'anna';
  renderLibrary();
  applyChrome();
}

function renderLibrary() {
  const books = recentBooks(library);
  const root = $('library-view');
  const open = el('button', { className: 'primary', textContent: 'Open a PDF…', onclick: () => void pickFile() });
  root.replaceChildren(
    el('h1', { textContent: 'Library' }),
    el('div', { className: 'muted', textContent: books.length ? `${books.length} book${books.length > 1 ? 's' : ''}` : 'Your books will appear here.' }),
    el('div', { className: 'dropzone' }, open, el('div', { textContent: 'or drop a PDF anywhere in this window' })),
  );
  if (!books.length) return;
  const last = books[0];
  const cont = el('button', { className: 'continue', onclick: () => void openPath(last.path) },
    el('span', { className: 'muted', textContent: 'Continue reading' }), el('strong', { textContent: last.title }),
    el('span', { className: 'muted', textContent: `${percent(last.page, last.pageCount)}%` }));
  root.insertBefore(cont, root.querySelector('.dropzone'));
  const shelf = el('div', { className: 'shelf' });
  for (const b of books) {
    const pct = percent(b.page, b.pageCount);
    const cover = el('div', { className: 'cover', textContent: b.cover ? '' : b.title });
    if (b.cover) cover.style.backgroundImage = `url(${b.cover})`;
    const remove = el('button', { className: 'remove', textContent: '×', title: 'Remove from library (the file is kept)' });
    remove.onclick = (e) => {
      e.stopPropagation();
      if (s?.book.id === b.id) closeBook();
      library = removeBook(library, b.id);
      persist();
      renderLibrary();
      applyChrome();
    };
    const bar = el('div', { className: 'bar' }, el('i'));
    (bar.firstChild as HTMLElement).style.width = `${pct}%`;
    const card = el('div', { className: 'card', title: b.path }, cover, remove,
      el('div', { className: 'name', textContent: b.title }), bar,
      el('div', { className: 'meta', textContent: `${pct}% · ${b.pageCount} pages` }));
    card.dataset.id = b.id;
    card.onclick = () => void openPath(b.path);
    void window.anna.fileExists(b.path).then((ok) => { if (!ok) { card.classList.add('missing'); card.title = `File not found: ${b.path}`; } });
    shelf.append(card);
  }
  root.append(shelf);
}

async function pickFile() {
  const p = await window.anna.openDialog();
  if (p) await openPath(p);
}

// ---------- opening a book ----------

async function openPath(path: string) {
  const seq = ++openSeq;
  let doc: Doc;
  try {
    doc = await loadPdf(await window.anna.readFile(path));
  } catch (e) {
    toast(`Couldn’t open this PDF. ${(e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}`);
    return;
  }
  const [title, toc, labels] = await Promise.all([docTitle(doc), outline(doc), pageLabels(doc)]);
  if (seq !== openSeq) return void doc.loadingTask.destroy(); // a newer open won
  closeBook();
  const opened = openBook(library, path, { title, pageCount: doc.numPages });
  library = opened.lib;
  const book = opened.book;
  $('library-view').hidden = true;
  $('title').textContent = book.title;
  document.title = `${book.title} — anna`;
  const pageView = new PageView($('page-view'), doc, (p) => { if (settings.view === 'page') onReadingPage(p); }, jumpToPage, zoom);
  backStack = [];
  forwardStack = [];
  s = { doc, book, toc, labels, pageView, words: [], pageStrings: [], extracted: 0, page: book.page, enteredPage: performance.now() };
  // A book keeps its own page layout; a new one starts from the last layout used.
  settings = sanitizeSettings({ ...settings, ...book.layout, view: book.view });
  if (!book.layout) setBook({ layout: { fit: settings.fit, zoom: settings.zoom, spread: settings.spread, crop: settings.crop } });
  renderToc();
  renderNotes();
  applyChrome();
  $('page-view').hidden = settings.view !== 'page';
  $('book-view').hidden = settings.view !== 'book';
  await pageView.init(settings, s.book.page);
  if (s?.doc !== doc) return; // closed or replaced while the first page rendered
  if (settings.view === 'book') showBookView(s.book.block);
  applyChrome();
  persist();
  if (!book.cover) coverDataUrl(doc).then((cover) => { if (s?.book.id === book.id) setBook({ cover }); }).catch(() => {});
  void extractAll(s);
}

function closeBook() {
  if (!s) return;
  s.aloud?.stop();
  s.pageView.destroy();
  s.bookView?.destroy();
  void s.doc.loadingTask.destroy();
  $('book-view').replaceChildren();
  s = undefined;
  CSS.highlights?.clear();
}

/** Extract text from every page in the background: feeds Book view, search and time-left. */
async function extractAll(sess: Session) {
  const texts: PageText[] = []; // positioned text is only needed until reflow is done
  for (let i = 0; i < sess.doc.numPages; i++) {
    if (s !== sess) return;
    try { texts[i] = await pageText(sess.doc, i); } catch { texts[i] = { pageIndex: i, width: 1, height: 1, items: [] }; }
    const str = texts[i].items.map((t) => t.str).join(' ');
    sess.pageStrings[i] = str;
    sess.words[i] = countWords(str);
    sess.extracted = i + 1;
    if (i % 10 === 9 || i === sess.doc.numPages - 1) {
      applyChrome();
      await new Promise((r) => setTimeout(r)); // stay responsive on long books
    }
  }
  sess.blocks = reflow(texts);
  if (s === sess && settings.view === 'book' && !sess.bookView) showBookView(sess.book.block);
  if (s === sess) {
    const q = $<HTMLInputElement>('search-input').value;
    if (q) runSearch(q);
  }
}

// ---------- views ----------

function showBookView(block?: number) {
  if (!s) return;
  const root = $('book-view');
  if (!s.blocks) {
    root.replaceChildren(el('div', { className: 'preparing', textContent: 'Preparing book view…' }));
    return; // extractAll() calls back here when ready
  }
  const sess = s;
  const blocks = s.blocks;
  const target = block ?? blocks.findIndex((b) => b.page >= sess.page);
  if (!sess.bookView) {
    sess.bookView = new BookView(root, blocks, sess.book.highlights, settings, {
      onPosition: (b, screen, screens) => {
        bookScreen = { screen, screens };
        if (settings.view !== 'book') return;
        setBook({ block: b });
        onReadingPage(sess.blocks![b]?.page ?? 0);
      },
      onCreateHighlights: (list) => {
        const made: Highlight[] = list.map((h) => ({ ...h, id: newId(), note: '', page: sess.blocks![h.block].page, created: Date.now() }));
        setBook({ highlights: [...sess.book.highlights, ...made] });
        sess.bookView?.setHighlights(sess.book.highlights);
        renderNotes();
      },
      onMarkClick: (id, at) => openNote(id, at),
    }, Math.max(0, target));
  }
  requestAnimationFrame(() => sess.bookView?.goToBlock(Math.max(0, target)));
}

function setView(view: 'page' | 'book') {
  if (!s || settings.view === view) return;
  s.aloud?.stop();
  const page = s.page;
  const keepBlock = s.blocks?.[s.book.block]?.page === page ? s.book.block : undefined;
  setSettings({ view });
  setBook({ view });
  $('page-view').hidden = view !== 'page';
  $('book-view').hidden = view !== 'book';
  if (view === 'book') showBookView(keepBlock);
  else s.pageView.goTo(page);
}

// ---------- jump history (back / forward, like a browser) ----------

interface Spot { page: number; block: number }
let backStack: Spot[] = [];
let forwardStack: Spot[] = [];

const here = (): Spot => ({ page: s?.page ?? 0, block: s?.book.block ?? 0 });

function goToSpot(spot: Spot) {
  if (settings.view === 'book' && s?.bookView && s.blocks?.[spot.block]?.page === spot.page) s.bookView.goToBlock(spot.block);
  else goToPage(spot.page);
}

/** Remember where we are, then run a jump. */
function jump(go: () => void) {
  backStack = [...backStack.slice(-49), here()];
  forwardStack = [];
  go();
}

function travel(from: Spot[], to: Spot[]) {
  const spot = from.pop();
  if (!spot) return toast('Nothing to go back to');
  to.push(here());
  goToSpot(spot);
}

const jumpToPage = (page: number) => jump(() => goToPage(page));

function goToPage(page: number) {
  if (!s) return;
  if (settings.view === 'book' && s.bookView) s.bookView.goToBlock(s.bookView.blockForPage(page));
  else s.pageView.goTo(page);
}

async function applyPageOptions() {
  if (!s) return;
  setBook({ layout: { fit: settings.fit, zoom: settings.zoom, spread: settings.spread, crop: settings.crop } });
  await s.pageView.setOptions(settings);
  applyChrome();
}

function zoom(dir: 1 | -1) {
  if (!s) return;
  if (settings.view === 'book') {
    setSettings({ fontSize: settings.fontSize + dir * 2 });
    return s.bookView?.setOptions(settings);
  }
  const z = Math.round(s.pageView.scaleValue * (dir > 0 ? 1.15 : 1 / 1.15) * 100) / 100;
  setSettings({ fit: 'custom', zoom: z });
  void applyPageOptions();
}

// ---------- sidebar ----------

function toggleSidebar(tab?: 'toc' | 'notes' | 'search') {
  const sb = $('sidebar');
  const current = document.querySelector<HTMLElement>('.tabs .active')?.dataset.tab;
  if (!sb.hidden && (!tab || tab === current)) sb.hidden = true;
  else {
    sb.hidden = false;
    if (tab) selectTab(tab);
  }
}

function selectTab(tab: string) {
  for (const b of document.querySelectorAll<HTMLElement>('.tabs button')) b.classList.toggle('active', b.dataset.tab === tab);
  for (const t of ['toc', 'notes', 'search']) $(`tab-${t}`).hidden = t !== tab;
  if (tab === 'search') $('search-input').focus();
}

function renderToc() {
  const root = $('tab-toc');
  if (!s?.toc.length) return root.replaceChildren(el('p', { className: 'muted', textContent: 'This PDF has no table of contents.' }));
  root.replaceChildren(...s.toc.map((t) => {
    const b = el('button', { className: 'toc-item', disabled: t.page < 0 }, el('span', { className: 'pg', textContent: t.page >= 0 ? label(t.page) : '' }), t.title);
    b.style.paddingLeft = `${8 + t.depth * 14}px`;
    b.dataset.title = t.title;
    b.dataset.page = String(t.page);
    b.onclick = () => jumpToPage(t.page);
    return b;
  }));
}

function renderNotes() {
  const root = $('tab-notes');
  if (!s) return;
  const book = s.book;
  const exportBtn = el('button', { textContent: 'Export Markdown', onclick: () => void exportNotes() });
  const items: HTMLElement[] = [];
  for (const b of book.bookmarks) {
    const it = el('div', { className: 'note-item' }, el('div', { textContent: `★ ${b.label}` }), el('div', { className: 'meta', textContent: `Page ${label(b.page)}` }));
    it.onclick = () => jumpToPage(b.page);
    items.push(it);
  }
  for (const h of [...book.highlights].sort((a, b) => a.block - b.block || a.start - b.start)) {
    const it = el('div', { className: 'note-item' }, el('blockquote', { textContent: h.text }));
    if (h.note) it.append(el('div', { textContent: h.note }));
    it.append(el('div', { className: 'meta', textContent: `Page ${label(h.page)}` }));
    it.onclick = () => jump(() => {
      if (settings.view !== 'book') setView('book');
      s?.bookView?.goToBlock(h.block);
    });
    items.push(it);
  }
  root.replaceChildren(
    el('div', { className: 'notes-head' }, el('span', { className: 'muted', textContent: `${book.highlights.length} highlights · ${book.bookmarks.length} bookmarks` }), exportBtn),
    ...(items.length ? items : [el('p', { className: 'muted', textContent: 'Select text in Book view to highlight it. Press M to bookmark a page.' })]),
  );
}

async function exportNotes() {
  if (!s) return;
  const ok = await window.anna.exportNotes(`${s.book.title} — notes.md`, toMarkdown(s.book, label));
  if (ok) toast('Notes exported');
}

function toggleBookmarkHere() {
  if (!s) return;
  const { entry } = chapterAt(s.page);
  const had = s.book.bookmarks.some((b) => b.page === s!.page);
  setBook({ bookmarks: toggleBookmark(s.book.bookmarks, s.page, entry ? `${entry.title}, p. ${label(s.page)}` : `Page ${label(s.page)}`) });
  toast(had ? 'Bookmark removed' : 'Bookmarked');
  renderNotes();
  updateStatus();
}

// ---------- search ----------

function runSearch(q: string) {
  if (!s) return;
  const list = $('search-results');
  const status = $('search-status');
  const hits = search(s.pageStrings, q);
  const indexing = s.extracted < s.doc.numPages ? ` (indexing ${Math.round((s.extracted / s.doc.numPages) * 100)}%…)` : '';
  status.textContent = q.trim().length < 2 ? '' : `${hits.length === 500 ? '500+' : hits.length} result${hits.length === 1 ? '' : 's'}${indexing}`;
  const fq = fold(q.trim());
  list.replaceChildren(...hits.map((h) => {
    const li = el('li');
    const i = fold(h.snippet).indexOf(fq);
    li.append(el('span', { className: 'muted', textContent: `p. ${label(h.page)}  ` }), h.snippet.slice(0, i), el('b', { textContent: h.snippet.slice(i, i + fq.length) }), h.snippet.slice(i + fq.length));
    li.onclick = () => jump(() => openHit(h.page, fq));
    return li;
  }));
}

function openHit(page: number, fq: string) {
  if (!s) return;
  if (settings.view === 'book' && s.bookView && s.blocks) {
    const from = Math.max(0, s.bookView.blockForPage(page) - 3);
    let i = s.blocks.findIndex((b, j) => j >= from && fold(b.text).includes(fq));
    if (i === -1) i = s.bookView.blockForPage(page);
    s.bookView.goToBlock(i);
    markInBlock(i, fq);
  } else s.pageView.goTo(page);
}

/** Paint the search term inside a block using the CSS Custom Highlight API. */
function markInBlock(i: number, fq: string) {
  const blockEl = document.querySelector(`#book-view [data-b="${i}"]`);
  if (!blockEl || !CSS.highlights) return;
  const ranges: Range[] = [];
  const walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = fold(n.textContent ?? '');
    for (let k = t.indexOf(fq); k !== -1; k = t.indexOf(fq, k + fq.length)) {
      const r = new Range();
      r.setStart(n, k);
      r.setEnd(n, Math.min(k + fq.length, n.textContent!.length));
      ranges.push(r);
    }
  }
  CSS.highlights.set('search', new Highlight(...ranges));
}

// ---------- notes popover ----------

let noteId: string | undefined;

function openNote(id: string, at: DOMRect) {
  const h = s?.book.highlights.find((x) => x.id === id);
  if (!h) return;
  noteId = id;
  const pop = $('popover-note');
  $('note-quote').textContent = h.text;
  $<HTMLTextAreaElement>('note-text').value = h.note;
  pop.hidden = false;
  pop.style.left = `${Math.min(window.innerWidth - 300, Math.max(8, at.left))}px`;
  pop.style.top = `${Math.min(window.innerHeight - 260, at.bottom + 8)}px`;
  $('note-text').focus();
}

function saveNote(remove = false) {
  if (!s || !noteId) return;
  const id = noteId;
  const list = remove ? s.book.highlights.filter((h) => h.id !== id) : s.book.highlights.map((h) => (h.id === id ? { ...h, note: $<HTMLTextAreaElement>('note-text').value } : h));
  setBook({ highlights: list });
  s.bookView?.setHighlights(list);
  renderNotes();
  closePopovers();
}

function closePopovers() {
  $('popover-note').hidden = true;
  $('popover-type').hidden = true;
  noteId = undefined;
}

// ---------- read aloud ----------

function toggleReadAloud() {
  if (!s) return;
  if (s.aloud?.active) return s.aloud.stop();
  if (!ReadAloud.supported) return toast('Read aloud needs system voices, which aren’t available here');
  if (settings.view !== 'book') setView('book');
  if (!s.blocks || !s.bookView) return toast('Book view is still preparing');
  const sess = s;
  const mark = (i?: number) => {
    document.querySelector('#book-view .speaking')?.classList.remove('speaking');
    if (i !== undefined) document.querySelector(`#book-view [data-b="${i}"]`)?.classList.add('speaking');
  };
  sess.aloud ??= new ReadAloud(sess.blocks!, (i) => { mark(i); sess.bookView?.goToBlock(i); }, (error) => {
    mark();
    applyChrome();
    if (error) toast(`Read aloud stopped: no usable system voice (${error})`);
  });
  sess.aloud.start(sess.book.block);
  applyChrome();
}

// ---------- shortcuts ----------

function act(a: Action) {
  if (a === 'help') return void $<HTMLDialogElement>('dlg-help').showModal();
  if (a === 'open') return void pickFile();
  if (a === 'library') return showLibrary();
  if (a === 'cycleTheme') return setSettings({ theme: THEMES[(THEMES.indexOf(settings.theme) + 1) % THEMES.length] });
  if (a === 'escape') { closePopovers(); CSS.highlights?.clear(); s?.aloud?.stop(); return; }
  if (a === 'fullscreen') return void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  if (!s || !$('library-view').hidden) return;
  const book = settings.view === 'book' ? s.bookView : undefined;
  const pv = s.pageView;
  switch (a) {
    case 'next': return book ? book.turn(1) : pv.goTo(pv.page + (settings.spread ? 2 : 1));
    case 'prev': return book ? book.turn(-1) : pv.goTo(pv.page - (settings.spread ? 2 : 1));
    case 'nextScreen': return book ? book.turn(1) : pv.scrollScreen(1);
    case 'prevScreen': return book ? book.turn(-1) : pv.scrollScreen(-1);
    case 'first': return book ? book.first() : pv.goTo(0);
    case 'last': return book ? book.last() : pv.goTo(s.doc.numPages - 1);
    case 'rulerDown': return book?.nudgeRuler(1);
    case 'rulerUp': return book?.nudgeRuler(-1);
    case 'readAloud': return toggleReadAloud();
    case 'back': return travel(backStack, forwardStack);
    case 'forward': return travel(forwardStack, backStack);
    case 'toggleView': return setView(settings.view === 'page' ? 'book' : 'page');
    case 'toggleSidebar': return toggleSidebar('toc');
    case 'search': return toggleSidebar('search');
    case 'goto': {
      const d = $<HTMLDialogElement>('dlg-goto');
      $<HTMLInputElement>('goto-input').value = label(s.page);
      d.showModal();
      return $<HTMLInputElement>('goto-input').select();
    }
    case 'bookmark': return toggleBookmarkHere();
    case 'zoomIn': return zoom(1);
    case 'zoomOut': return zoom(-1);
    case 'fitWidth': setSettings({ fit: 'width' }); return void applyPageOptions();
    case 'fitPage': setSettings({ fit: 'page' }); return void applyPageOptions();
    case 'spread': setSettings({ spread: !settings.spread }); return void applyPageOptions();
    case 'crop': setSettings({ crop: !settings.crop }); return void applyPageOptions();
    case 'ruler': setSettings({ ruler: !settings.ruler }); return s.bookView?.setOptions(settings);
  }
}

function onKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement;
  const typing = target.closest('input, textarea, select, [contenteditable]');
  if (typing && e.key !== 'Escape') return;
  if (typing && e.key === 'Escape') { (target as HTMLElement).blur(); closePopovers(); return; }
  if (document.querySelector('dialog[open]')) return;
  const a = actionFor(e);
  if (!a) return;
  // Arrow up/down keep native scrolling in Page view.
  if ((a === 'rulerDown' || a === 'rulerUp') && !(settings.view === 'book' && settings.ruler && s?.bookView)) return;
  e.preventDefault();
  act(a);
}

function goToLabel(text: string) {
  if (!s) return;
  const t = text.trim();
  const byLabel = s.labels?.findIndex((l) => l.toLowerCase() === t.toLowerCase()) ?? -1;
  const p = byLabel >= 0 ? byLabel : Number.parseInt(t, 10) - 1;
  if (Number.isFinite(p)) jumpToPage(Math.max(0, Math.min(s.doc.numPages - 1, p)));
}

// ---------- wiring ----------

function wire() {
  const click = (id: string, fn: () => void) => $(id).addEventListener('click', fn);
  click('btn-library', () => (s && !$('library-view').hidden ? backToBook() : showLibrary()));
  click('btn-sidebar', () => toggleSidebar('toc'));
  click('btn-view-page', () => setView('page'));
  click('btn-view-book', () => setView('book'));
  click('btn-zoom-in', () => act('zoomIn'));
  click('btn-zoom-out', () => act('zoomOut'));
  click('btn-fit-width', () => act('fitWidth'));
  click('btn-fit-page', () => act('fitPage'));
  click('btn-spread', () => act('spread'));
  click('btn-crop', () => act('crop'));
  click('btn-ruler', () => act('ruler'));
  click('btn-aloud', () => act('readAloud'));
  click('btn-theme', () => act('cycleTheme'));
  click('btn-search', () => act('search'));
  click('btn-bookmark', () => act('bookmark'));
  click('btn-help', () => act('help'));
  click('note-save', () => saveNote());
  click('note-delete', () => saveNote(true));
  click('btn-type', () => {
    const pop = $('popover-type');
    pop.hidden = !pop.hidden;
    const r = $('btn-type').getBoundingClientRect();
    pop.style.left = `${Math.min(window.innerWidth - 300, r.left - 120)}px`;
    pop.style.top = `${r.bottom + 6}px`;
  });
  const typeInput = (id: string, key: keyof Settings, parse: (v: string) => unknown) =>
    $(id).addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      setSettings({ [key]: parse(t.type === 'checkbox' ? String(t.checked) : t.value) } as Partial<Settings>);
      s?.bookView?.setOptions(settings);
    });
  typeInput('opt-font', 'font', (v) => v);
  typeInput('opt-size', 'fontSize', Number);
  typeInput('opt-leading', 'lineHeight', Number);
  typeInput('opt-measure', 'measure', Number);
  typeInput('opt-justify', 'justify', (v) => v === 'true');

  for (const b of document.querySelectorAll<HTMLElement>('.tabs button')) b.addEventListener('click', () => selectTab(b.dataset.tab!));
  let searchTimer: number | undefined;
  $('search-input').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => runSearch((e.target as HTMLInputElement).value), 150);
  });
  $('search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') ($('search-results').firstElementChild as HTMLElement | null)?.click();
  });
  $('goto-form').addEventListener('submit', () => goToLabel($<HTMLInputElement>('goto-input').value));
  $('progress').addEventListener('click', (e) => {
    if (!s) return;
    const r = $('progress').getBoundingClientRect();
    jumpToPage(Math.round(((e.clientX - r.left) / r.width) * (s.doc.numPages - 1)));
  });
  document.addEventListener('mousedown', (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest('.popover, #btn-type, mark')) closePopovers();
  });

  $('help-table').replaceChildren(...KEYMAP.map((k) =>
    el('tr', {}, el('td', {}, ...k.keys.slice(0, 2).map((key) => el('kbd', { textContent: key.replace('Mod', navigator.platform.includes('Mac') ? '⌘' : 'Ctrl').replace(' ', 'Space') }))), el('td', { textContent: k.label }))));

  window.addEventListener('keydown', onKey);
  window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('dragging');
    const f = [...(e.dataTransfer?.files ?? [])].find((x) => /\.pdf$/i.test(x.name));
    if (f) void openPath(window.anna.pathForFile(f));
    else toast('Drop a PDF file');
  });
  window.addEventListener('beforeunload', () => window.anna.saveStoreSync({ settings, library }));
  window.anna.onOpenFile((p) => void openPath(p));
  window.anna.onMenu((m) => (m === 'export' ? void exportNotes() : act(m as Action)));
}

function backToBook() {
  if (!s) return;
  $('library-view').hidden = true;
  $('page-view').hidden = settings.view !== 'page';
  $('book-view').hidden = settings.view !== 'book';
  $('title').textContent = s.book.title;
  applyChrome();
}

async function main() {
  const stored = (await window.anna.loadStore()) as { settings?: unknown; library?: Library };
  settings = sanitizeSettings(stored.settings);
  library = stored.library && typeof stored.library === 'object' ? stored.library : {};
  wire();
  showLibrary();
  const pending = await window.anna.pendingFile();
  if (pending) await openPath(pending);
}

void main();

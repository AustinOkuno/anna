/** Book view: reflowed text laid out as e-book pages using CSS columns. */
import { segments } from '../core/annotations';
import type { Highlight } from '../core/library';
import type { Block } from '../core/reflow';
import type { Settings } from '../core/settings';

export type BookViewOptions = Pick<Settings, 'font' | 'fontSize' | 'lineHeight' | 'measure' | 'justify' | 'ruler'>;
export interface NewHighlight { block: number; start: number; end: number; text: string }
export interface BookViewCallbacks {
  onPosition(block: number, screen: number, screens: number): void;
  onCreateHighlights(list: NewHighlight[]): void;
  onMarkClick(id: string, at: DOMRect): void;
}

const GAP = 64;
const FONTS = { serif: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif", sans: "-apple-system, 'Segoe UI', Inter, Roboto, sans-serif", mono: "'SF Mono', Menlo, Consolas, monospace" };

export class BookView {
  private frame = document.createElement('div');
  private flow = document.createElement('div');
  private ruler = document.createElement('div');
  private hlButton = document.createElement('button');
  private els: HTMLElement[] = [];
  private step = 1;
  private screen = 0;
  private screenCount = 1;
  private wheelAcc = 0;
  private wheelLock = 0;
  private pending: NewHighlight[] = [];
  private raf = 0;
  private anchor = 0;
  private abort = new AbortController();
  private resize: ResizeObserver; // block the reader is on; survives relayouts and hidden states

  constructor(private root: HTMLElement, private blocks: Block[], private highlights: Highlight[], private opts: BookViewOptions, private cb: BookViewCallbacks, startBlock = 0) {
    this.anchor = startBlock;
    this.frame.className = 'book-frame';
    this.flow.className = 'book-flow';
    this.ruler.className = 'ruler';
    this.hlButton.className = 'hl-button';
    this.hlButton.textContent = 'Highlight';
    this.hlButton.hidden = true;
    this.frame.append(this.flow, this.ruler);
    root.replaceChildren(this.frame, this.hlButton);
    if (!blocks.length) {
      this.flow.innerHTML = '<p class="empty">This PDF has no selectable text (it is probably scanned), so it can’t be reflowed. Page view still works.</p>';
    } else this.render();
    this.applyOptions();
    this.resize = new ResizeObserver(() => this.relayout());
    this.resize.observe(root);
    root.addEventListener('wheel', (e) => this.onWheel(e), { passive: false, signal: this.abort.signal });
    this.flow.addEventListener('mouseup', () => setTimeout(() => this.onSelect()));
    this.flow.addEventListener('click', (e) => {
      const m = (e.target as HTMLElement).closest('mark[data-h]') as HTMLElement | null;
      if (m && window.getSelection()?.isCollapsed) this.cb.onMarkClick(m.dataset.h!, m.getBoundingClientRect());
    });
    this.frame.addEventListener('mousemove', (e) => this.moveRuler(e.clientY));
    this.hlButton.addEventListener('mousedown', (e) => e.preventDefault());
    this.hlButton.addEventListener('click', () => {
      this.cb.onCreateHighlights(this.pending);
      window.getSelection()?.removeAllRanges();
      this.hlButton.hidden = true;
    });
  }

  get block(): number { return this.anchor; }

  /** First block that starts on this screen; if none does (one long paragraph), the one running through it. */
  private firstVisible(): number {
    const start = this.screen * this.step - 1, end = start + this.step;
    let carried = 0;
    for (let i = 0; i < this.els.length; i++) {
      const x = this.els[i].offsetLeft;
      if (x >= start) return x < end ? i : carried;
      carried = i;
    }
    return carried;
  }

  destroy() {
    this.abort.abort();
    this.resize.disconnect();
    cancelAnimationFrame(this.raf);
    this.root.replaceChildren();
  }

  /** Coalesce rapid changes (slider drags) into one relayout per frame. */
  setOptions(o: BookViewOptions) {
    this.opts = o;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.applyOptions());
  }

  setHighlights(list: Highlight[]) {
    const touched = new Set([...this.highlights, ...list].map((h) => h.block));
    this.highlights = list;
    for (const i of touched) if (this.els[i]) this.fill(this.els[i], i);
  }

  goToBlock(i: number) {
    this.anchor = Math.max(0, Math.min(i, this.els.length - 1));
    const el = this.els[this.anchor];
    this.show(el ? Math.floor((el.offsetLeft + 1) / this.step) : 0, false);
  }

  /** Screen containing the first block from a PDF page (for switching views). */
  blockForPage(page: number): number {
    const i = this.blocks.findIndex((b) => b.page >= page);
    return i === -1 ? Math.max(0, this.blocks.length - 1) : i;
  }

  turn(dir: 1 | -1) { this.show(this.screen + dir); }
  first() { this.show(0); }
  last() { this.show(this.screenCount - 1); }

  /** Move the reading ruler by whole lines (keyboard). */
  nudgeRuler(dir: 1 | -1) {
    const top = parseFloat(this.ruler.style.top || '0');
    this.placeRuler(top + dir * this.lineHeightPx());
  }

  private render() {
    const frag = document.createDocumentFragment();
    this.els = this.blocks.map((b, i) => {
      const el = document.createElement(b.type === 'heading' ? 'h2' : 'p');
      el.dataset.b = String(i);
      if (b.type === 'heading' && i > 0 && this.blocks[i - 1].page !== b.page) el.classList.add('chapter');
      this.fill(el, i);
      frag.append(el);
      return el;
    });
    this.flow.append(frag);
  }

  private fill(el: HTMLElement, i: number) {
    const hs = this.highlights.filter((h) => h.block === i);
    el.replaceChildren(...segments(this.blocks[i].text, hs).map((s) => {
      if (!s.highlight) return document.createTextNode(s.text);
      const m = document.createElement('mark');
      m.dataset.h = s.highlight;
      if (hs.find((h) => h.id === s.highlight)?.note) m.classList.add('has-note');
      m.textContent = s.text;
      return m;
    }));
  }

  private applyOptions() {
    const s = this.root.style;
    s.setProperty('--book-font', FONTS[this.opts.font]);
    s.setProperty('--book-size', `${this.opts.fontSize}px`);
    s.setProperty('--book-leading', String(this.opts.lineHeight));
    this.root.classList.toggle('justify', this.opts.justify);
    this.ruler.hidden = !this.opts.ruler;
    this.relayout();
  }

  private lineHeightPx() { return this.opts.fontSize * this.opts.lineHeight; }

  private relayout() {
    if (!this.root.clientWidth) return; // hidden: lay out when shown
    const availW = Math.max(240, this.root.clientWidth - 96);
    const availH = Math.max(200, this.root.clientHeight - 72);
    const ch = this.opts.fontSize * 0.5; // average glyph width ≈ 0.5em for book serifs
    const colW = Math.min(this.opts.measure * ch, availW);
    const cols = availW >= colW * 2 + GAP ? 2 : 1;
    const frameW = Math.floor(cols * colW + (cols - 1) * GAP);
    // Snap height to whole lines so no line is cut at the bottom of a page.
    const lh = this.lineHeightPx();
    const h = Math.floor(availH / lh) * lh;
    Object.assign(this.frame.style, { width: `${frameW}px`, height: `${h}px` });
    Object.assign(this.flow.style, { width: `${frameW}px`, height: `${h}px`, columnCount: String(cols), columnGap: `${GAP}px` });
    this.root.classList.toggle('two-col', cols === 2);
    this.step = frameW + GAP;
    this.screenCount = Math.max(1, Math.round((this.frame.scrollWidth + GAP) / this.step));
    this.goToBlock(this.anchor);
  }

  private show(screen: number, updateAnchor = true) {
    this.screenCount = Math.max(1, Math.round((this.frame.scrollWidth + GAP) / this.step));
    this.screen = Math.max(0, Math.min(screen, this.screenCount - 1));
    this.frame.scrollLeft = this.screen * this.step;
    this.hlButton.hidden = true;
    if (updateAnchor && this.root.clientWidth) this.anchor = this.firstVisible();
    this.cb.onPosition(this.anchor, this.screen, this.screenCount);
  }

  private onWheel(e: WheelEvent) {
    e.preventDefault();
    const now = performance.now();
    if (now < this.wheelLock) return;
    this.wheelAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(this.wheelAcc) > 40) {
      this.turn(this.wheelAcc > 0 ? 1 : -1);
      this.wheelAcc = 0;
      this.wheelLock = now + 280;
    }
  }

  private moveRuler(clientY: number) {
    if (!this.opts.ruler) return;
    this.placeRuler(clientY - this.frame.getBoundingClientRect().top - this.lineHeightPx() / 2);
  }

  private placeRuler(top: number) {
    const lh = this.lineHeightPx();
    const max = this.frame.clientHeight - lh;
    this.ruler.style.top = `${Math.max(0, Math.min(max, Math.round(top / lh) * lh))}px`;
    this.ruler.style.height = `${lh}px`;
  }

  private onSelect() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return void (this.hlButton.hidden = true);
    const range = sel.getRangeAt(0);
    const blockOf = (n: Node) => (n instanceof Element ? n : n.parentElement)?.closest('[data-b]') as HTMLElement | null;
    const startEl = blockOf(range.startContainer), endEl = blockOf(range.endContainer);
    this.pending = [];
    if (!startEl || !endEl) return void (this.hlButton.hidden = true);
    const a = Number(startEl.dataset.b), z = Number(endEl.dataset.b);
    const offset = (el: HTMLElement, node: Node, off: number) => {
      const r = document.createRange();
      r.setStart(el, 0);
      r.setEnd(node, off);
      return r.toString().length;
    };
    for (let i = a; i <= z; i++) {
      const text = this.blocks[i].text;
      const start = i === a ? offset(startEl, range.startContainer, range.startOffset) : 0;
      const end = i === z ? offset(endEl, range.endContainer, range.endOffset) : text.length;
      if (end > start && text.slice(start, end).trim()) this.pending.push({ block: i, start, end, text: text.slice(start, end) });
    }
    if (!this.pending.length) return void (this.hlButton.hidden = true);
    const rect = range.getBoundingClientRect();
    const host = this.root.getBoundingClientRect();
    Object.assign(this.hlButton.style, { left: `${rect.left - host.left + rect.width / 2}px`, top: `${rect.top - host.top - 40}px` });
    this.hlButton.hidden = false;
  }
}

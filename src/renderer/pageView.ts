/** Page view: faithful pages in continuous scroll, optional two-page spread and margin crop. */
import type { PDFPageProxy } from 'pdfjs-dist';
import { contentBox, unionBox, type Box } from '../core/crop';
import type { Fit } from '../core/settings';
import { destPage, renderCanvas, type Doc } from './pdf';

export interface PageViewOptions { fit: Fit; zoom: number; spread: boolean; crop: boolean }

const GAP = 16;
const MAX_RENDERED = 12;

export class PageView {
  private slots: HTMLDivElement[] = [];
  private rendered = new Set<number>(); // pages drawn (or drawing) in the current build
  private near = new Set<number>();     // pages inside the observer's margin right now
  private gen = 0;                      // bumped on every rebuild; stale async work checks it
  private cropGen = 0;
  private abort = new AbortController();
  private resize: ResizeObserver;
  private observer?: IntersectionObserver;
  private base = { w: 612, h: 792 }; // page 1 size at scale 1
  private cropFrac: Box = { x: 0, y: 0, w: 1, h: 1 };
  private scale = 1;
  private current = 0;
  private opts: PageViewOptions = { fit: 'width', zoom: 1, spread: false, crop: false };
  private cache = new Map<number, Promise<PDFPageProxy>>();

  constructor(private root: HTMLElement, private doc: Doc, private onPage: (page: number) => void, private onLink: (page: number) => void, onPinch: (dir: 1 | -1) => void) {
    const signal = this.abort.signal;
    root.addEventListener('scroll', () => this.updateCurrent(), { passive: true, signal });
    root.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // Ctrl/⌘ + wheel or trackpad pinch zooms
      e.preventDefault();
      onPinch(e.deltaY < 0 ? 1 : -1);
    }, { passive: false, signal });
    this.resize = new ResizeObserver(() => this.layout());
    this.resize.observe(root);
  }

  get page() { return this.current; }
  get scaleValue() { return this.scale; }

  async init(opts: PageViewOptions, startPage: number) {
    const vp = (await this.getPage(0)).getViewport({ scale: 1 });
    this.base = { w: vp.width, h: vp.height };
    this.opts = opts;
    if (opts.crop) this.cropFrac = await this.computeCrop();
    this.build();
    this.goTo(startPage);
  }

  async setOptions(opts: PageViewOptions) {
    const cropChanged = opts.crop !== this.opts.crop;
    this.opts = opts;
    if (cropChanged) {
      const gen = ++this.cropGen; // a quick second toggle wins over a slow first one
      const box = opts.crop ? await this.computeCrop() : { x: 0, y: 0, w: 1, h: 1 };
      if (gen !== this.cropGen) return;
      this.cropFrac = box;
    }
    const page = this.current;
    this.build();
    this.goTo(page);
  }

  goTo(page: number) {
    page = Math.max(0, Math.min(this.doc.numPages - 1, page));
    const slot = this.slots[page];
    if (slot) this.root.scrollTop = (slot.parentElement as HTMLElement).offsetTop - GAP;
    this.current = page;
    this.onPage(page);
  }

  /** Scroll by one screen (pages are tall, so "next screen" is the natural space-bar unit). */
  scrollScreen(dir: 1 | -1) { this.root.scrollBy({ top: dir * (this.root.clientHeight - 48) }); }

  destroy() {
    this.gen++;
    this.observer?.disconnect();
    this.resize.disconnect();
    this.abort.abort();
    this.root.replaceChildren();
  }

  private getPage(i: number) {
    let p = this.cache.get(i);
    if (!p) this.cache.set(i, (p = this.doc.getPage(i + 1)));
    return p;
  }

  private computeScale(): number {
    const cols = this.opts.spread ? 2 : 1;
    const w = this.base.w * this.cropFrac.w, h = this.base.h * this.cropFrac.h;
    const availW = Math.max(200, this.root.clientWidth - GAP * (cols + 1) - 12);
    const availH = Math.max(200, this.root.clientHeight - GAP * 2);
    const fitW = availW / (w * cols);
    if (this.opts.fit === 'width') return Math.min(fitW, 3);
    if (this.opts.fit === 'page') return Math.min(fitW, availH / h);
    return this.opts.zoom;
  }

  /** Sample a few pages at low resolution and union their content boxes. */
  private async computeCrop(): Promise<Box> {
    const n = this.doc.numPages;
    const sample = [...new Set([0.25, 0.4, 0.5, 0.6, 0.75].map((f) => Math.min(n - 1, Math.floor(n * f))))];
    const boxes: Box[] = [];
    for (const i of sample) {
      const c = await renderCanvas(await this.getPage(i), 0.5);
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      const b = contentBox(data, c.width, c.height);
      boxes.push({ x: b.x / c.width, y: b.y / c.height, w: b.w / c.width, h: b.h / c.height });
    }
    return unionBox(boxes) ?? { x: 0, y: 0, w: 1, h: 1 };
  }

  private build() {
    this.observer?.disconnect();
    this.gen++;
    this.rendered.clear();
    this.near.clear();
    this.scale = this.computeScale();
    const w = Math.floor(this.base.w * this.cropFrac.w * this.scale);
    const h = Math.floor(this.base.h * this.cropFrac.h * this.scale);
    const frag = document.createDocumentFragment();
    this.slots = [];
    const perRow = this.opts.spread ? 2 : 1;
    // Book spreads: page 1 (the cover) stands alone on the right, like a printed book.
    const rows: number[][] = [];
    if (perRow === 2) {
      rows.push([0]);
      for (let i = 1; i < this.doc.numPages; i += 2) rows.push(i + 1 < this.doc.numPages ? [i, i + 1] : [i]);
    } else for (let i = 0; i < this.doc.numPages; i++) rows.push([i]);
    for (const r of rows) {
      const row = document.createElement('div');
      row.className = 'page-row';
      for (const i of r) {
        const slot = document.createElement('div');
        slot.className = 'page-slot';
        slot.dataset.page = String(i);
        slot.style.width = `${w}px`;
        slot.style.height = `${h}px`;
        slot.setAttribute('aria-label', `Page ${i + 1}`);
        this.slots[i] = slot;
        row.append(slot);
      }
      frag.append(row);
    }
    this.root.replaceChildren(frag);
    this.observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const p = Number((e.target as HTMLElement).dataset.page);
        if (e.isIntersecting) { this.near.add(p); void this.draw(p); } else this.near.delete(p);
      }
    }, { root: this.root, rootMargin: '100% 0px' });
    this.slots.forEach((s) => this.observer!.observe(s));
  }

  private layout() {
    if (this.opts.fit === 'custom' || !this.slots.length) return;
    if (!this.root.clientWidth) return; // hidden
    if (Math.abs(this.computeScale() - this.scale) > 0.01) { const p = this.current; this.build(); this.goTo(p); }
  }

  private async draw(i: number) {
    if (this.rendered.has(i)) return;
    const { gen, scale } = this;
    this.rendered.add(i);
    try {
      const canvas = await renderCanvas(await this.getPage(i), scale, window.devicePixelRatio || 1);
      const links = await this.links(i, scale);
      if (gen !== this.gen || !this.rendered.has(i)) return; // rebuilt or evicted meanwhile
      canvas.style.left = `${-this.cropFrac.x * this.base.w * scale}px`;
      canvas.style.top = `${-this.cropFrac.y * this.base.h * scale}px`;
      this.slots[i].replaceChildren(canvas, ...links);
      this.slots[i].classList.add('rendered');
      this.evict();
    } catch {
      if (gen === this.gen) this.rendered.delete(i); // let a later scroll retry
    }
  }

  /** Clickable overlays for the page's link annotations (internal jumps and web links). */
  private async links(i: number, scale: number): Promise<HTMLElement[]> {
    const page = await this.getPage(i);
    const vp = page.getViewport({ scale });
    const annots = await page.getAnnotations({ intent: 'display' }).catch(() => []);
    const dx = this.cropFrac.x * this.base.w * scale, dy = this.cropFrac.y * this.base.h * scale;
    return annots.filter((a) => a.subtype === 'Link' && (a.dest || a.url)).map((a) => {
      const [x1, y1] = vp.convertToViewportPoint(a.rect[0], a.rect[1]);
      const [x2, y2] = vp.convertToViewportPoint(a.rect[2], a.rect[3]);
      const link = document.createElement('a');
      link.className = 'pdf-link';
      Object.assign(link.style, { left: `${Math.min(x1, x2) - dx}px`, top: `${Math.min(y1, y2) - dy}px`, width: `${Math.abs(x2 - x1)}px`, height: `${Math.abs(y2 - y1)}px` });
      if (a.url) {
        link.href = a.url;
        link.target = '_blank';
        link.title = a.url;
      } else {
        link.href = '#';
        link.onclick = async (e) => {
          e.preventDefault();
          const p = await destPage(this.doc, a.dest);
          if (p >= 0) this.onLink(p);
        };
      }
      return link;
    });
  }

  /** Drop canvases far from the reading position to keep memory flat on long books. */
  private evict() {
    if (this.rendered.size <= MAX_RENDERED) return;
    // Only pages outside the observer margin may go, farthest from the reader first.
    const far = [...this.rendered].filter((p) => !this.near.has(p)).sort((a, b) => Math.abs(b - this.current) - Math.abs(a - this.current));
    for (const p of far.slice(0, this.rendered.size - MAX_RENDERED)) {
      this.rendered.delete(p);
      this.slots[p].replaceChildren();
      this.slots[p].classList.remove('rendered');
    }
  }

  private updateCurrent() {
    const mid = this.root.scrollTop + this.root.clientHeight * 0.33;
    let lo = 0, hi = this.slots.length - 1;
    while (lo < hi) { // last slot whose row starts above the reading line
      const m = Math.ceil((lo + hi) / 2);
      if ((this.slots[m].parentElement as HTMLElement).offsetTop <= mid) lo = m; else hi = m - 1;
    }
    while (lo > 0 && this.slots[lo - 1].parentElement === this.slots[lo].parentElement) lo--;
    this.setCurrent(lo);
  }

  private setCurrent(p: number) {
    if (p === this.current) return;
    this.current = p;
    this.onPage(p);
  }
}

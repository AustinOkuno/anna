/** Page view: faithful pages in continuous scroll, optional two-page spread and margin crop. */
import type { PDFPageProxy } from 'pdfjs-dist';
import { contentBox, unionBox, type Box } from '../core/crop';
import type { Fit } from '../core/settings';
import { renderPage, type Doc } from './pdf';

export interface PageViewOptions { fit: Fit; zoom: number; spread: boolean; crop: boolean }

const GAP = 16;
const MAX_RENDERED = 12;

export class PageView {
  private slots: HTMLDivElement[] = [];
  private rendered = new Map<number, number>(); // page -> scale it was rendered at
  private observer?: IntersectionObserver;
  private base = { w: 612, h: 792 }; // page 1 size at scale 1
  private cropFrac: Box = { x: 0, y: 0, w: 1, h: 1 };
  private scale = 1;
  private current = 0;
  private opts: PageViewOptions = { fit: 'width', zoom: 1, spread: false, crop: false };
  private cache = new Map<number, Promise<PDFPageProxy>>();

  constructor(private root: HTMLElement, private doc: Doc, private onPage: (page: number) => void) {
    root.addEventListener('scroll', () => this.updateCurrent(), { passive: true });
    new ResizeObserver(() => this.layout()).observe(root);
  }

  get page() { return this.current; }
  get scaleValue() { return this.scale; }

  async init(opts: PageViewOptions, startPage: number) {
    const vp = (await this.getPage(0)).getViewport({ scale: 1 });
    this.base = { w: vp.width, h: vp.height };
    this.opts = opts;
    if (opts.crop) await this.computeCrop();
    this.build();
    this.goTo(startPage);
  }

  async setOptions(opts: PageViewOptions) {
    const page = this.current;
    const cropChanged = opts.crop !== this.opts.crop;
    this.opts = opts;
    if (cropChanged) this.cropFrac = opts.crop ? await this.computeCrop() : { x: 0, y: 0, w: 1, h: 1 };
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

  destroy() { this.observer?.disconnect(); this.root.replaceChildren(); }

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
      const page = await this.getPage(i);
      const vp = page.getViewport({ scale: 0.5 });
      const c = document.createElement('canvas');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      await page.render({ canvas: c, viewport: vp }).promise;
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      const b = contentBox(data, c.width, c.height);
      boxes.push({ x: b.x / c.width, y: b.y / c.height, w: b.w / c.width, h: b.h / c.height });
    }
    this.cropFrac = unionBox(boxes) ?? { x: 0, y: 0, w: 1, h: 1 };
    return this.cropFrac;
  }

  private build() {
    this.observer?.disconnect();
    this.rendered.clear();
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
      for (const e of entries) if (e.isIntersecting) void this.draw(Number((e.target as HTMLElement).dataset.page));
    }, { root: this.root, rootMargin: '100% 0px' });
    this.slots.forEach((s) => this.observer!.observe(s));
  }

  private layout() {
    if (this.opts.fit === 'custom' || !this.slots.length) return;
    if (Math.abs(this.computeScale() - this.scale) > 0.01) { const p = this.current; this.build(); this.goTo(p); }
  }

  private async draw(i: number) {
    if (this.rendered.get(i) === this.scale) return;
    const scale = this.scale;
    this.rendered.set(i, scale);
    const page = await this.getPage(i);
    const canvas = document.createElement('canvas');
    await renderPage(page, canvas, scale);
    if (this.scale !== scale) return; // layout changed while rendering
    canvas.style.left = `${-this.cropFrac.x * this.base.w * scale}px`;
    canvas.style.top = `${-this.cropFrac.y * this.base.h * scale}px`;
    this.slots[i].replaceChildren(canvas);
    this.slots[i].classList.add('rendered');
    this.evict(i);
  }

  /** Drop canvases far from the reading position to keep memory flat on long books. */
  private evict(around: number) {
    if (this.rendered.size <= MAX_RENDERED) return;
    const far = [...this.rendered.keys()].sort((a, b) => Math.abs(b - around) - Math.abs(a - around));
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

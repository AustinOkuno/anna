/** Thin wrapper over pdf.js: loading, text extraction, outline, page rendering. */
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { PageText, TextItem } from '../core/reflow';

pdfjs.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';

export type Doc = PDFDocumentProxy;
export interface TocEntry { title: string; page: number; depth: number }

export async function loadPdf(data: Uint8Array): Promise<Doc> {
  return pdfjs.getDocument({ data, standardFontDataUrl: './standard_fonts/', cMapUrl: './cmaps/', cMapPacked: true }).promise;
}

export async function docTitle(doc: Doc): Promise<string | undefined> {
  const meta = await doc.getMetadata().catch(() => undefined);
  const t = (meta?.info as { Title?: unknown } | undefined)?.Title;
  return typeof t === 'string' && t.trim() ? t.trim() : undefined;
}

export async function pageText(doc: Doc, index: number): Promise<PageText> {
  const page = await doc.getPage(index + 1);
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: TextItem[] = [];
  for (const it of content.items) {
    if (!('str' in it) || !it.str) continue;
    const [a, b, , , e, f] = it.transform as number[];
    const size = it.height || Math.hypot(a, b);
    items.push({ str: it.str, x: e, y: f, w: it.width, h: size });
  }
  return { pageIndex: index, width: vp.width, height: vp.height, items };
}

/** Resolve an internal destination (named or explicit) to a 0-based page index. */
export async function destPage(doc: Doc, dest: unknown): Promise<number> {
  try {
    const d = typeof dest === 'string' ? await doc.getDestination(dest) : (dest as unknown[] | null);
    if (d?.[0] == null) return -1;
    return typeof d[0] === 'number' ? d[0] : await doc.getPageIndex(d[0] as Parameters<Doc['getPageIndex']>[0]);
  } catch {
    return -1;
  }
}

/** Flatten the PDF outline into a list with resolved 0-based page indices. */
export async function outline(doc: Doc): Promise<TocEntry[]> {
  const root = await doc.getOutline().catch(() => null);
  const out: TocEntry[] = [];
  async function walk(nodes: NonNullable<typeof root>, depth: number) {
    for (const n of nodes) {
      out.push({ title: n.title, page: await destPage(doc, n.dest), depth }); // -1: not clickable
      if (n.items?.length) await walk(n.items, depth + 1);
    }
  }
  if (root) await walk(root, 0);
  return out;
}

export async function pageLabels(doc: Doc): Promise<string[] | null> {
  return doc.getPageLabels().catch(() => null);
}

/** Render a page to a new canvas. `pixelRatio` > 1 renders sharper for HiDPI screens at the same CSS size. */
export async function renderCanvas(page: PDFPageProxy, scale: number, pixelRatio = 1): Promise<HTMLCanvasElement> {
  const vp = page.getViewport({ scale: scale * pixelRatio });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  canvas.style.width = `${Math.floor(vp.width / pixelRatio)}px`;
  canvas.style.height = `${Math.floor(vp.height / pixelRatio)}px`;
  await page.render({ canvas, viewport: vp }).promise;
  return canvas;
}

/** Small JPEG of page 1 for the library shelf. */
export async function coverDataUrl(doc: Doc, width = 180): Promise<string> {
  const page = await doc.getPage(1);
  const canvas = await renderCanvas(page, width / page.getViewport({ scale: 1 }).width);
  return canvas.toDataURL('image/jpeg', 0.72);
}

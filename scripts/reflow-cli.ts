/**
 * Print a PDF as anna's Book view would reflow it. For tuning reflow on real books.
 * Usage: npm run reflow -- book.pdf [firstPage] [lastPage]   (1-based, inclusive)
 */
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync } from 'node:fs';
import { reflow, type PageText } from '../src/core/reflow';

const [file, from = '1', to] = process.argv.slice(2);
if (!file) throw new Error('usage: reflow-cli <file.pdf> [first] [last]');
const doc = await getDocument({ data: new Uint8Array(readFileSync(file)) }).promise;
const last = Math.min(doc.numPages, Number(to ?? doc.numPages));
const pages: PageText[] = [];
for (let i = Number(from) - 1; i < last; i++) {
  const page = await doc.getPage(i + 1);
  const vp = page.getViewport({ scale: 1 });
  const items = (await page.getTextContent()).items.flatMap((it) => {
    if (!('str' in it) || !it.str) return [];
    const [a, b, , , e, f] = it.transform as number[];
    return [{ str: it.str, x: e, y: f, w: it.width, h: it.height || Math.hypot(a, b) }];
  });
  pages.push({ pageIndex: i, width: vp.width, height: vp.height, items });
}
for (const b of reflow(pages)) console.log(b.type === 'heading' ? `\n## ${b.text}\n` : `[p${b.page + 1}] ${b.text}\n`);

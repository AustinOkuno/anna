import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const FIXTURE = resolve(__dirname, '../fixtures/sample-book.pdf');
const dataDir = mkdtempSync(join(tmpdir(), 'anna-e2e-'));
const pageErrors: string[] = [];

async function launch(file?: string): Promise<{ app: ElectronApplication; page: Page }> {
  const args = [resolve(__dirname, '../../dist/main.js'), '--no-sandbox', ...(file ? [file] : [])];
  const app = await electron.launch({ args, env: { ...process.env, ANNA_DATA_DIR: dataDir } });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => { pageErrors.push(String(e)); console.error('pageerror:', e); });
  return { app, page };
}

test.describe.serial('anna', () => {
  let app: ElectronApplication;
  let page: Page;

  test('F1/F4: opens a PDF from the command line and renders page 1', async () => {
    ({ app, page } = await launch(FIXTURE));
    await expect(page.locator('#title')).toHaveText("The Keeper's Notebook");
    await expect(page.locator('.page-slot[data-page="0"] canvas')).toBeVisible();
    await expect(page.locator('#status-right')).toContainText('Page 1 of 9');
    await expect(page.locator('.page-slot')).toHaveCount(9);
  });

  test('F16/F17: PDF links jump, and Back returns', async () => {
    await page.locator('.page-slot[data-page="0"] .pdf-link').click();
    await expect(page.locator('#status-right')).toContainText('Page 4 of 9');
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(page.locator('#status-right')).toContainText('Page 1 of 9');
    await page.keyboard.press('Alt+ArrowRight');
    await expect(page.locator('#status-right')).toContainText('Page 4 of 9');
  });

  test('F10: table of contents jumps to a chapter', async () => {
    await page.keyboard.press('t');
    await expect(page.locator('.toc-item')).toHaveCount(3);
    await page.locator('.toc-item', { hasText: 'Chapter Three' }).click();
    await expect(page.locator('#status-right')).toContainText('Page 7 of 9');
    await expect(page.locator('#status-left')).toHaveText('Chapter Three: The Letter');
  });

  test('F11: shows time left once text is indexed', async () => {
    await expect(page.locator('#status-right')).toContainText('min left in chapter');
  });

  test('F4/F5/F6: zoom, spread and crop change the layout', async () => {
    const width = () => page.locator('.page-slot[data-page="6"]').evaluate((e) => e.getBoundingClientRect().width);
    await expect.poll(width).toBeGreaterThan(0); // a relayout may be in flight after the sidebar opened
    await page.waitForTimeout(300);
    const before = await width();
    await page.keyboard.press('-');
    await expect.poll(width).toBeLessThan(before);
    await page.keyboard.press('w');
    await page.keyboard.press('d');
    await expect(page.locator('.page-row').first().locator('.page-slot')).toHaveCount(1); // cover alone
    await expect(page.locator('.page-row').nth(1).locator('.page-slot')).toHaveCount(2);
    const spreadW = await page.locator('.page-slot[data-page="1"]').evaluate((e) => e.getBoundingClientRect().width);
    await page.keyboard.press('d');
    await page.keyboard.press('f');
    const uncropped = await page.locator('.page-slot[data-page="1"]').evaluate((e) => e.getBoundingClientRect().height / e.getBoundingClientRect().width);
    await page.keyboard.press('c');
    await expect.poll(() => page.locator('.page-slot[data-page="1"]').evaluate((e) => e.getBoundingClientRect().height / e.getBoundingClientRect().width)).not.toBeCloseTo(uncropped, 2);
    expect(spreadW).toBeGreaterThan(0);
    await page.keyboard.press('c');
  });

  test('F7: Book view reflows text without running headers and keeps the chapter', async () => {
    // In a spread the current page is the left page, so re-anchor on the chapter first.
    await page.locator('.toc-item', { hasText: 'Chapter Three' }).click();
    await page.keyboard.press('b');
    const flow = page.locator('.book-flow');
    await expect(flow.locator('h2', { hasText: 'Chapter Three: The Letter' })).toBeInViewport();
    await expect(flow).not.toContainText('NOTEBOOK');
    await expect(flow).toContainText('the lighthouse. It stood'); // de-hyphenated "ligh- thouse"
    await expect(page.locator('#status-left')).toHaveText('Chapter Three: The Letter');
  });

  test('F8: typography controls change the text size', async () => {
    const size = () => page.locator('.book-flow').evaluate((e) => getComputedStyle(e).fontSize);
    const before = await size();
    await page.keyboard.press('+');
    await expect.poll(size).not.toBe(before);
  });

  test('F15: reading ruler toggles and moves by lines', async () => {
    const ruler = page.locator('.ruler');
    await expect(ruler).toBeHidden();
    await page.keyboard.press('r');
    await expect(ruler).toBeVisible();
    const top = () => ruler.evaluate((e) => parseFloat((e as HTMLElement).style.top || '0'));
    const before = await top();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect.poll(top).toBeGreaterThan(before);
    await page.keyboard.press('r');
    await expect(ruler).toBeHidden();
  });

  test('F21: read aloud toggles from Book view', async () => {
    const btn = page.locator('#btn-aloud');
    await page.keyboard.press('a');
    // Starts on the current paragraph. CI machines have no voices, so it may stop at once with a notice.
    await expect(page.locator('.book-flow .speaking').or(page.locator('#toast', { hasText: 'Read aloud' }))).toBeVisible();
    if ((await btn.getAttribute('aria-pressed')) === 'true') await page.keyboard.press('a');
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
  });

  test('F12: search finds a word and jumps to it', async () => {
    await page.keyboard.press('Control+f');
    await page.locator('#search-input').fill('extraordinary');
    await expect(page.locator('#search-results li').first()).toContainText('p. 4');
    await page.locator('#search-results li').first().click();
    await expect(page.locator('#status-left')).toHaveText('Chapter Two: The Storm');
  });

  test('F13: highlight in Book view, add a note, bookmark', async () => {
    await page.keyboard.press('Escape');
    const p = page.locator('.book-flow p', { hasText: 'extraordinary' }).first();
    await p.evaluate((el) => {
      const r = document.createRange();
      r.setStart(el.firstChild!, 0);
      r.setEnd(el.firstChild!, 16);
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(r);
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await page.locator('.hl-button').click();
    await expect(page.locator('.book-flow mark')).toHaveText('Inside the tower');
    await page.locator('.book-flow mark').click();
    await page.locator('#note-text').fill('foreshadowing');
    await page.locator('#note-save').click();
    await page.keyboard.press('m');
    await page.locator('.tabs button[data-tab="notes"]').click();
    await expect(page.locator('#tab-notes')).toContainText('1 highlights · 1 bookmarks');
    await expect(page.locator('#tab-notes')).toContainText('foreshadowing');
  });

  test('F9: themes cycle and persist', async () => {
    await page.keyboard.press('n');
    await expect(page.locator('body')).toHaveClass(/theme-sepia/);
  });

  test('F14: help lists shortcuts', async () => {
    await page.keyboard.press('?');
    await expect(page.locator('#dlg-help')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('F2/F3: library remembers the book and resumes position, view and theme', async () => {
    await page.waitForTimeout(600); // debounced save
    await app.close();
    ({ app, page } = await launch());
    await expect(page.locator('.card .name')).toHaveText("The Keeper's Notebook");
    const size = await page.evaluate(() => [window.outerWidth, window.outerHeight]);
    expect(size[0]).toBeGreaterThan(600); // F18: window bounds restored (saved on close)
    await expect(page.locator('body')).toHaveClass(/theme-sepia/);
    await expect(page.locator('.continue')).toContainText("The Keeper's Notebook");
    await page.locator('.continue').click();
    await expect(page.locator('.book-flow mark')).toHaveText('Inside the tower');
    await expect(page.locator('#status-left')).toHaveText('Chapter Two: The Storm');
  });

  test('F23: page layout (crop, spread) is remembered per book', async () => {
    const ratio = () => page.locator('.page-slot[data-page="1"]').evaluate((e) => e.getBoundingClientRect().height / e.getBoundingClientRect().width);
    const openFile = (p: string) => app.evaluate(({ BrowserWindow }, f) => BrowserWindow.getAllWindows()[0].webContents.send('open-file', f), p);
    await page.keyboard.press('b'); // Page view
    await page.keyboard.press('f');
    const plain = await ratio();
    await page.keyboard.press('c'); // crop this book
    await expect.poll(ratio).not.toBeCloseTo(plain, 2);
    const other = join(dataDir, 'second-book.pdf');
    copyFileSync(FIXTURE, other);
    await openFile(other);
    await expect(page.locator('#status-right')).toContainText('Page 1 of 9'); // the copy starts at page 1
    await expect(page.locator('#btn-crop')).toHaveAttribute('aria-pressed', 'true'); // new books start from the last layout
    await page.keyboard.press('c'); // uncrop the second book
    await expect(page.locator('#btn-crop')).toHaveAttribute('aria-pressed', 'false');
    // Regression: the first book's view must not report positions for the second one.
    await page.locator('#page-view').hover();
    await page.mouse.wheel(0, 200);
    await page.waitForTimeout(300);
    await expect(page.locator('#status-right')).toContainText(/Page [12] of 9/);
    await openFile(FIXTURE);
    await expect(page.locator('#status-right')).not.toContainText('Page 1 of 9');
    await expect(page.locator('#btn-crop')).toHaveAttribute('aria-pressed', 'true');
  });

  test('removing the open book from the library closes it cleanly', async () => {
    await page.keyboard.press('Control+l');
    const card = page.locator('.card', { hasText: "The Keeper's Notebook" }).first();
    const count = await page.locator('.card').count();
    await card.hover();
    await card.locator('.remove').click();
    await expect(page.locator('.card')).toHaveCount(count - 1);
    await expect(page.locator('#btn-library')).toHaveText('Library');
    expect(pageErrors).toEqual([]);
    await app.close();
  });
});

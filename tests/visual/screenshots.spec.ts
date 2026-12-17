/**
 * Visual check, not a regression test: saves screenshots of the main screens so a
 * human or agent can look at them. Run: npm run shots  (images go to $SHOTS_DIR or /tmp/anna-shots)
 */
import { _electron as electron, test } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('screenshots', async () => {
  const out = process.env.SHOTS_DIR || join(tmpdir(), 'anna-shots');
  mkdirSync(out, { recursive: true });
  const app = await electron.launch({
    args: [resolve(__dirname, '../../dist/main.js'), '--no-sandbox', resolve(__dirname, '../fixtures/sample-book.pdf')],
    env: { ...process.env, ANNA_DATA_DIR: mkdtempSync(join(tmpdir(), 'anna-shots-')) },
  });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => console.log('pageerror:', e));
  const shot = async (name: string) => { await page.waitForTimeout(700); await page.screenshot({ path: join(out, `${name}.png`) }); };
  await shot('1-page-view');
  await page.keyboard.press('t');
  await page.keyboard.press('b');
  await shot('2-book-view-sidebar');
  await page.keyboard.press('n');
  await page.keyboard.press('n');
  await page.keyboard.press('t');
  await page.keyboard.press('b');
  await page.keyboard.press('d');
  await shot('3-dark-spread');
  await page.keyboard.press('Control+l');
  await shot('4-library');
  console.log('screenshots in', out);
  await app.close();
});

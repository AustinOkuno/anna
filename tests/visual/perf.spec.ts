/** Manual perf probe: BIG_PDF=/path/to/book.pdf npx playwright test -c tests/visual perf */
import { _electron as electron, test } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('perf', async () => {
  test.skip(!process.env.BIG_PDF, 'set BIG_PDF');
  test.setTimeout(180_000);
  const t0 = Date.now();
  const app = await electron.launch({ args: [resolve(__dirname, '../../dist/main.js'), '--no-sandbox', process.env.BIG_PDF!], env: { ...process.env, ANNA_DATA_DIR: mkdtempSync(join(tmpdir(), 'anna-perf-')) } });
  const page = await app.firstWindow();
  await page.locator('.page-slot canvas').first().waitFor();
  console.log('first page visible ms', Date.now() - t0);
  await page.waitForFunction(() => /min left|done/.test(document.getElementById('status-right')!.textContent ?? ''), null, { timeout: 170_000 });
  console.log('text indexed ms', Date.now() - t0);
  const t1 = Date.now();
  await page.keyboard.press('b');
  await page.locator('.book-flow p').first().waitFor();
  console.log('book view ms', Date.now() - t1);
  const t2 = Date.now();
  await page.keyboard.press('+');
  await page.waitForTimeout(50);
  console.log('relayout ms', Date.now() - t2, await page.locator('#status-right').textContent());
  await app.close();
});

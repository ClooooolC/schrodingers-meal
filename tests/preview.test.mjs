import { chromium } from 'playwright';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';

const resultsDir = new URL('../test-results/', import.meta.url);
await mkdir(resultsDir, { recursive: true });
let executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
if (!executablePath && process.platform === 'win32') {
  for (const local of [process.env.LOCALAPPDATA, path.join(homedir(), 'AppData/Local')].filter(Boolean)) {
    const cache = path.join(local, 'ms-playwright');
    const dirs = (await readdir(cache).catch(() => [])).filter(x => /^chromium-\d+$/.test(x)).sort().reverse();
    if (dirs[0]) { executablePath = path.join(cache, dirs[0], 'chrome-win64', 'chrome.exe'); break; }
  }
}
const browser = await chromium.launch({ headless: true, executablePath });
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
try {
  await page.goto(base);
  await page.waitForFunction(() => window.__mealPreview?.page.data.totalCount === 36);
  await page.locator('.mascot').waitFor();
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  const broken = await page.evaluate(() => [...document.images].filter(x => !x.complete || x.naturalWidth === 0).map(x => x.src));
  assert.deepEqual(broken, []);
  await page.screenshot({ path: new URL('desktop-home.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: new URL('mobile-home.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });
  await page.locator('.open-button').click();
  await page.locator('.result-name').waitFor();
  const firstMeal = await page.locator('.result-name').textContent();
  await page.locator('.result-heart').click();
  await page.evaluate(() => Promise.all([...document.images].map(image => image.decode().catch(() => {}))));
  await page.screenshot({ path: new URL('mobile-result.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });
  await page.locator('.result-content .primary-button').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.historyCount === 1);
  await page.locator('.result-content .reroll-button').click();
  await page.locator('.history-name').waitFor();
  assert.equal(await page.locator('.history-name').textContent(), firstMeal);
  await page.screenshot({ path: new URL('mobile-journal.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });

  await page.locator('.nav-item[data-tab="menu"]').click();
  await page.locator('.add-round').click();
  await page.locator('input[data-field="name"]').fill('老婆的拿手蛋炒饭');
  await page.locator('input[data-field="price"]').fill('20–30');
  await page.locator('[data-tag="清淡"]').click();
  await page.screenshot({ path: new URL('mobile-editor.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });
  await page.locator('.editor-sheet .primary-button').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.totalCount === 37);
  await page.locator('.search-input').fill('老婆');
  await page.waitForFunction(() => window.__mealPreview.page.data.menu.length === 1);
  assert.equal(await page.locator('.meal-name').textContent(), '老婆的拿手蛋炒饭');
  await page.locator('.card-heart').click();
  await page.locator('.card-action').click();
  await page.locator('input[data-field="name"]').fill('老婆的幸福蛋炒饭');
  await page.locator('.editor-sheet .primary-button').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.menu[0]?.name === '老婆的幸福蛋炒饭');
  await page.locator('.search-clear').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.menu.length === 37);
  await page.screenshot({ path: new URL('mobile-menu.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });
  await page.reload();
  await page.waitForFunction(() => window.__mealPreview?.page.data.totalCount === 37);
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.historyCount), 1);
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.favoriteCount), 2);

  await page.locator('.greeting-row .round-button').click();
  await page.locator('[data-tag="辣"]').click();
  await page.screenshot({ path: new URL('mobile-preferences.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true, animations: 'disabled' });
  await page.locator('.sheet-content .primary-button').click();
  assert.ok((await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude)).includes('辣'));
  await page.locator('.duo-card').click();
  await page.locator('input[data-field="coupleA"]').fill('火锅');
  await page.locator('input[data-field="coupleB"]').fill('烤肉');
  await page.locator('.couple-content .primary-button').click();
  await page.locator('.couple-result-name').waitFor();
  assert.ok(['火锅', '烤肉'].includes(await page.locator('.couple-result-name').textContent()));
  await page.locator('.couple-content .reroll-button').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.historyCount === 2);

  // Validate destructive action's cancel and confirm paths through the real UI.
  await page.locator('.nav-item[data-tab="journal"]').click();
  await page.locator('.history-delete').first().click();
  await page.locator('.confirm-actions button').first().click();
  assert.equal(await page.locator('.history-card').count(), 2);
  await page.locator('.history-delete').first().click();
  await page.locator('.confirm-yes').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.historyCount === 1);
  await page.locator('.nav-item[data-tab="home"]').click();
  for (const [width, height] of [[320, 667], [375, 667], [430, 932], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, `Horizontal page overflow at ${width}px`);
  }
  assert.equal(errors.length, 0, errors.slice(0, 3).join('\n'));
  console.log('UI passed: desktop/mobile, open/confirm, favorites, custom CRUD, persistence, search, preferences, couple decisions, record deletion and four responsive widths.');
  console.log('Screenshots: test-results/desktop-home.png and mobile-{home,result,menu,journal}.png');
} catch (error) {
  console.error('Browser errors:', errors.slice(0, 3));
  console.error('Visible page:', (await page.locator('body').innerText()).slice(0, 1600));
  await page.screenshot({ path: new URL('failure.png', resultsDir).pathname.replace(/^\/([A-Z]:)/, '$1'), fullPage: true }).catch(() => {});
  throw error;
} finally { await browser.close(); }

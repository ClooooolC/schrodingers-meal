import { chromium } from 'playwright';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';
const output = new URL('../test-results/', import.meta.url);
await mkdir(output, { recursive: true });
let executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
if (!executablePath && process.platform === 'win32') {
  for (const local of [process.env.LOCALAPPDATA, path.join(homedir(), 'AppData/Local')].filter(Boolean)) {
    const cache = path.join(local, 'ms-playwright'); const dirs = (await readdir(cache).catch(() => [])).filter(x => /^chromium-\d+$/.test(x)).sort().reverse();
    if (dirs[0]) { executablePath = path.join(cache, dirs[0], 'chrome-win64', 'chrome.exe'); break; }
  }
}
const browser = await chromium.launch({ headless: true, executablePath });
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1 });
const page = await context.newPage(); const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
async function capture(name) {
  await page.evaluate(() => Promise.all([...document.images].map(image => image.decode().catch(() => {}))));
  await page.screenshot({ path: path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '../test-results/', name + '.png'), fullPage: true, animations: 'disabled' });
}
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
async function nativeWidth(selector, expectedRpx) {
  const bounds = await page.locator(selector).first().evaluate(el => ({ width: el.getBoundingClientRect().width, screen: document.querySelector('#app').getBoundingClientRect().width }));
  assert.ok(Math.abs(bounds.width - expectedRpx * bounds.screen / 750) < 2, `${selector} width ${bounds.width} must follow ${expectedRpx}rpx`);
}
async function selectJournal(section) {
  await page.locator(`.section-shortcuts [data-section="${section}"]`).click();
  await page.locator(`#section-${section}`).waitFor();
  assert.equal(await page.locator('.section-card').count(), 1, 'Only the selected journal module should be rendered');
  assert.equal(await page.locator('.section-shortcuts button').count(), 3);
  assert.equal(await page.locator('.shortcut-active').getAttribute('data-section'), section);
  assert.equal(await page.evaluate(() => window.scrollY), 0, 'Switching modules must show their beginning');
}
try {
  // Reproduce the reported v2 fixed-width button failure without changing files.
  const probe = await context.newPage(); await probe.setViewportSize({ width: 390, height: 844 });
  await probe.route('**/mini/app.json', async route => {
    const response = await route.fetch(); const config = await response.json();
    await route.fulfill({ response, json: { ...config, style: 'v2' } });
  });
  await probe.goto(base); await probe.waitForFunction(() => window.__mealPreview?.page.data.baseCount > 1400);
  await probe.locator('.nav-item[data-tab="journal"]').click();
  assert.ok((await probe.locator('.toggle-switch').boundingBox()).width > 150, 'Native v2 preset must reproduce the oversized switch');
  await probe.close();
  await page.goto(base);
  await page.waitForFunction(() => window.__mealPreview?.page.data.baseCount > 1400);
  assert.equal(await page.locator('.nav-item').count(), 2);
  assert.equal(await page.locator('.home-setting').count(), 2);
  assert.equal(await page.locator('.duo-card,.section-heading .section-aside').count(), 0);
  await capture('desktop-home');
  await page.setViewportSize({ width: 390, height: 844 }); await capture('mobile-home');

  await page.locator('.open-button').click(); await page.locator('.result-name').waitFor();
  for (const [width, height] of [[320, 667], [390, 844], [430, 932]]) {
    await page.setViewportSize({ width, height });
    const photo = await page.locator('.result-picture').boundingBox();
    assert.ok(Math.abs(photo.width - photo.height) < 1, 'Result photo must stay square at every mobile width');
    assert.ok(photo.width < 120, 'Small catalog photos must not be enlarged into banners');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Result overflows at ${width}`);
    const settings = await page.locator('.home-settings').boundingBox();
    const navigation = await page.locator('.bottom-nav').boundingBox();
    assert.ok(settings.y + settings.height <= navigation.y, 'Result actions and settings must stay above bottom navigation');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.historyCount), 0);
  const firstName = await page.locator('.result-name').textContent();
  await page.locator('.reroll-button').click();
  await page.waitForFunction(name => window.__mealPreview.page.data.result?.name !== name && !window.__mealPreview.page.data.opening, firstName);
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.historyCount), 0);
  await capture('mobile-result');
  await page.locator('.accept-button').click(); await page.waitForFunction(() => window.__mealPreview.page.data.historyCount === 1);
  await capture('mobile-result-saved');
  await page.locator('.journal-link').click();
  await page.locator('#section-history .history-row').waitFor();
  await selectJournal('preferences');
  await page.locator('#section-preferences').waitFor();
  assert.ok(await page.locator('#section-preferences').isVisible());
  assert.equal(await page.locator('.section-card').count(), 1);
  assert.equal(await page.locator('#section-library,#section-history').count(), 0);
  await nativeWidth('.toggle-switch', 92);
  const preferencePositions = await page.locator('#section-preferences .option-chip').evaluateAll(els => els.map(el => ({ width: el.getBoundingClientRect().width, top: Math.round(el.getBoundingClientRect().top) })));
  assert.ok(preferencePositions.every(item => item.width < 140));
  assert.ok(new Set(preferencePositions.map(item => item.top)).size < 5, 'Preference chips must wrap instead of becoming five wide rows');
  const unrestrictedButton = page.locator('#section-preferences .option-chip').filter({ hasText: '不限口味' });
  assert.equal(await unrestrictedButton.getAttribute('aria-pressed'), 'true', 'No exclusions must have a visible selected default');
  await page.locator('#section-preferences [data-tag="辣"]').click();
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude), ['辣']);
  assert.equal(await unrestrictedButton.getAttribute('aria-pressed'), 'false');
  await page.locator('#section-preferences [data-tag="海鲜"]').click();
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude), ['辣', '海鲜']);
  await page.locator('#section-preferences [data-tag="海鲜"]').click();
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude), ['辣']);
  const noRepeatBeforeReset = await page.evaluate(() => window.__mealPreview.page._state.preferences.noRepeat);
  await unrestrictedButton.click();
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude), []);
  assert.equal(await unrestrictedButton.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => window.__mealPreview.page._state.preferences.noRepeat), noRepeatBeforeReset);
  await page.locator('#section-preferences [data-tag="辣"]').click();
  await capture('mobile-journal');

  await selectJournal('history');
  assert.equal(await page.locator('.history-row').count(), 1);
  await capture('mobile-journal-history');
  await selectJournal('library');
  await capture('mobile-journal-library');
  await selectJournal('preferences');
  assert.ok(await page.locator('#section-preferences [data-tag="辣"]').evaluate(el => el.classList.contains('option-selected')), 'Preferences must survive switching modules');
  await page.locator('.nav-item[data-tab="home"]').click();
  await page.locator('.home-setting[data-section="library"]').click();
  assert.equal(await page.locator('.section-card').count(), 1);
  assert.ok(await page.locator('#section-library').isVisible(), 'Home shortcut must open the library directly');
  await page.locator('.nav-item[data-tab="home"]').click();
  await page.locator('.nav-item[data-tab="journal"]').click();
  assert.ok(await page.locator('#section-library').isVisible(), 'Returning to journal must preserve the selected module');
  await page.locator('#section-library .primary-button').click();
  await page.locator('.library-scroll .catalog-row').first().waitFor();
  await nativeWidth('.sheet-close', 56);
  assert.ok((await page.locator('.select-meal').first().boundingBox()).width < 100, 'Select action must not take the native 184px width');
  assert.equal(await page.locator('.catalog-row').count(), 30);
  assert.ok(await page.evaluate(() => window.__mealPreview.page.data.libraryItems.every(x => x.imageKind === 'photo')));
  const listHeight = await page.locator('.library-scroll').evaluate(el => el.clientHeight);
  assert.ok(listHeight > 150, 'Foundation list must have usable scrolling height');
  await capture('mobile-library');
  await page.locator('.library-search').fill('宫保鸡丁');
  await page.waitForFunction(() => window.__mealPreview.page.data.libraryItems.every(x => x.name.includes('宫保鸡丁')));
  const firstId = await page.locator('.catalog-row .select-meal').first().getAttribute('data-id');
  const oldCount = await page.evaluate(() => window.__mealPreview.page.data.myCount);
  const alreadySelected = await page.evaluate(id => window.__mealPreview.page._state.selectedIds.includes(id), firstId);
  await page.locator('.catalog-row .select-meal').first().click();
  await page.waitForFunction(({ oldCount, alreadySelected }) => window.__mealPreview.page.data.myCount === oldCount + (alreadySelected ? -1 : 1), { oldCount, alreadySelected });
  if (alreadySelected) await page.locator('.catalog-row .select-meal').first().click();
  await page.locator('.catalog-row .meal-info').first().click(); await page.locator('.detail-content').waitFor();
  assert.ok((await page.locator('.nutrition-summary').innerText()).includes('千卡'));
  assert.ok((await page.locator('.detail-picture .image-caption').innerText()).includes('照片'));
  await capture('mobile-detail');
  await page.locator('.detail-done').click(); await page.locator('.done-button').click();

  await page.locator('#section-library .secondary-button').click();
  const editorBounds = await page.locator('.form-category-grid .option-chip').evaluateAll(els => els.map(el => ({ left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right, top: Math.round(el.getBoundingClientRect().top) })));
  assert.equal(new Set(editorBounds.slice(0, 3).map(item => item.top)).size, 1);
  assert.ok(editorBounds[0].right <= editorBounds[1].left + 1 && editorBounds[1].right <= editorBounds[2].left + 1, 'Editor category buttons must not overlap');
  const saveWidth = await page.locator('.save-meal').evaluate(el => ({ button: el.getBoundingClientRect().width, parent: el.parentElement.getBoundingClientRect().width }));
  assert.ok(Math.abs(saveWidth.button - saveWidth.parent) < 2, 'Save button must fill the editor');
  await capture('mobile-editor');
  await page.locator('input[data-field="name"]').fill('自家的幸福蛋炒饭');
  await page.locator('input[data-field="kcal"]').fill('620');
  await page.locator('input[data-field="servingGrams"]').fill('400');
  await page.locator('.editor-content [data-tag="蛋奶"]').click();
  await page.locator('.save-meal').click();
  await page.waitForFunction(() => window.__mealPreview.page._state.customMeals.length === 1);
  const customId = await page.evaluate(() => window.__mealPreview.page._state.customMeals[0].id);
  await page.locator(`.row-text-button[data-id="${customId}"]`).filter({ hasText: '编辑' }).click();
  await page.locator('input[data-field="name"]').fill('自家的快乐蛋炒饭'); await page.locator('.save-meal').click();
  await page.waitForFunction(() => window.__mealPreview.page._state.customMeals[0].name === '自家的快乐蛋炒饭');
  await page.locator(`.row-text-button[data-id="${customId}"]`).filter({ hasText: '移出' }).click();
  await page.waitForFunction(id => !window.__mealPreview.page._state.selectedIds.includes(id), customId);
  await page.locator('#section-library .primary-button').click(); await page.locator('[data-scope="custom"]').click();
  assert.equal(await page.locator('.catalog-row').count(), 1); await page.locator('.select-meal').click(); await page.locator('.done-button').click();
  const selectedBeforeReload = await page.evaluate(() => window.__mealPreview.page._state.selectedIds);
  await page.reload(); await page.waitForFunction(() => window.__mealPreview?.page.data.baseCount > 1400);
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.selectedIds), selectedBeforeReload);
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude), ['辣']);
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.historyCount), 1);

  // A deliberately empty library must survive reload and must not draw from the foundation database.
  await page.locator('.home-setting[data-section="library"]').click();
  await page.locator('#section-library .subtle-link').click(); await page.locator('.confirm-actions button').first().click();
  assert.ok(await page.evaluate(() => window.__mealPreview.page.data.myCount > 0));
  await page.locator('#section-library .subtle-link').click(); await page.locator('.confirm-yes').click();
  await page.reload(); await page.waitForFunction(() => window.__mealPreview?.page.data.myCount === 0);
  await page.locator('.open-button').click(); assert.equal(await page.locator('.result-card').count(), 0);
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.historyCount), 1);

  await page.locator('.nav-item[data-tab="journal"]').click(); await selectJournal('history'); await page.locator('.history-delete').click();
  await page.locator('.confirm-actions button').first().click(); assert.equal(await page.locator('.history-row').count(), 1);
  await page.locator('.history-delete').click(); await page.locator('.confirm-yes').click();
  await page.waitForFunction(() => window.__mealPreview.page.data.historyCount === 0);
  await page.locator('.about-link').click();
  assert.ok((await page.locator('.license-copy').textContent()).includes('MIT License'));
  await page.locator('.about-content .primary-button').click();
  await page.locator('.nav-item[data-tab="home"]').click();
  const primaryData = await page.evaluate(() => localStorage.getItem('schrodingers-meal-v1'));
  await page.evaluate(() => localStorage.setItem('schrodingers-meal-v1', '{broken'));
  await page.reload(); await page.waitForFunction(() => window.__mealPreview?.page.data.storageReadOnly);
  await page.locator('.storage-retry').waitFor();
  await page.locator('.home-setting[data-section="preferences"]').click();
  assert.equal(await page.locator('.section-card').count(), 1);
  await page.locator('#section-preferences .option-chip').filter({ hasText: '不限口味' }).click();
  assert.deepEqual(await page.evaluate(() => window.__mealPreview.page._state.preferences.exclude), ['辣'], 'A failed reset must keep the saved preference selected');
  await page.locator('#section-preferences [data-tag="辣"]').click();
  assert.equal(await page.evaluate(() => localStorage.getItem('schrodingers-meal-v1')), '{broken', 'Read failure must not overwrite saved data');
  await page.evaluate(value => localStorage.setItem('schrodingers-meal-v1', value), primaryData);
  await page.locator('.storage-retry').click();
  assert.equal(await page.evaluate(() => window.__mealPreview.page.data.storageReadOnly), false);
  for (const [width, height] of [[320,667], [375,667], [430,932], [768,1024]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Overflow at ${width}`);
  }
  assert.equal(errors.length, 0, errors.slice(0, 3).join('\n'));
  console.log('UI passed: exclusive journal menus, direct home shortcuts, preserved module selection, native button sizing, full interaction flow, persistence and responsive layouts.');
} catch (error) {
  console.error('Browser errors:', errors.slice(0, 3)); console.error('Visible page:', (await page.locator('body').innerText()).slice(-1800));
  await capture('failure').catch(() => {}); throw error;
} finally { await browser.close(); }

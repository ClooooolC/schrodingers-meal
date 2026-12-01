const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../miniprogram/utils/meal-engine');
const { meals, categories, starterIds } = require('../miniprogram/data/meals');

test('large imported catalog has unique identities, complete portions, traceable estimates and local images', () => {
  assert.ok(meals.length > 1400); assert.equal(categories.length, 12);
  assert.equal(new Set(meals.map(x => x.id)).size, meals.length);
  assert.equal(new Set(meals.map(x => x.name)).size, meals.length);
  assert.equal(categories.reduce((sum, category) => sum + category.count, 0), meals.length);
  for (const meal of meals) {
    assert.ok(categories.some(x => x.id === meal.category));
    assert.ok(meal.kcal > 0 && meal.servingGrams > 0 && meal.kcalPer100g > 0);
    assert.equal(meal.nutritionQuality, 'estimated'); assert.ok(meal.sourceId && meal.ingredients.length);
    assert.ok(fs.existsSync(path.resolve(__dirname, '../miniprogram', '.' + meal.image)), meal.image);
  }
  const photos = require('../data-sources/photos.json');
  assert.ok(photos.length >= 100);
  assert.ok(photos.every(x => x.reviewStatus === 'approved' && x.title && x.sourceUrl));
  for (const meal of meals) {
    if (meal.imageKind === 'photo') assert.ok(meal.imageCredit.creator && meal.imageCredit.sourcePage);
    else { assert.equal(meal.imageKind, 'placeholder'); assert.equal(meal.image, '/assets/bowl-muted.png'); }
  }
});

test('random draws only from the personal list, rather than the entire foundation catalog', () => {
  let state = engine.cleanState(null);
  assert.equal(state.selectedIds.length, 24); assert.deepEqual(state.selectedIds, starterIds);
  const outsider = meals.find(x => !state.selectedIds.includes(x.id));
  assert.ok(!engine.candidates(state).pool.some(x => x.id === outsider.id));
  state = engine.selectMeal(state, outsider.id, true);
  assert.ok(engine.candidates(state).pool.some(x => x.id === outsider.id));
  state = engine.selectMeal(state, outsider.id, false);
  assert.ok(!engine.candidates(state).pool.some(x => x.id === outsider.id));
  assert.equal(engine.catalog(state).length, meals.length);
});

test('an intentionally empty personal list remains empty after restart', () => {
  const state = engine.cleanState({ version: 2, selectedIds: [], customMeals: [] });
  assert.equal(engine.candidates(state).pool.length, 0);
  assert.equal(engine.cleanState(JSON.parse(JSON.stringify(state))).selectedIds.length, 0);
  assert.equal(engine.choose([], null), null);
});

test('preference exclusions and 72-hour repeat avoidance compose without silently loosening conditions', () => {
  const now = Date.now(); const state = engine.cleanState(null);
  state.selectedIds = meals.map(x => x.id); state.preferences.exclude = ['辣', '肉类', '海鲜'];
  let pool = engine.candidates(state, {}, now).pool;
  assert.ok(pool.length > 0);
  assert.ok(pool.every(x => !x.tags.some(tag => state.preferences.exclude.includes(tag))));
  const meal = pool[0]; state.selectedIds = [meal.id];
  state.history = [{ id: 'h', name: meal.name, mealId: meal.id, time: now - 1000 }];
  assert.equal(engine.candidates(state, {}, now).pool.length, 0);
  state.history[0].time = now - 3 * 86400000;
  assert.equal(engine.candidates(state, {}, now).pool.length, 1);
  state.history[0].time = now; state.preferences.noRepeat = false;
  assert.equal(engine.candidates(state, {}, now).pool.length, 1);
});

test('reroll avoids the previous dish when alternatives exist and never records by itself', () => {
  const state = engine.cleanState(null); const pool = engine.candidates(state).pool;
  for (const random of [() => 0, () => .5, () => .99999]) assert.notEqual(engine.choose(pool, pool[0].id, random).id, pool[0].id);
  assert.equal(engine.choose([pool[0]], pool[0].id).id, pool[0].id);
  assert.equal(state.history.length, 0);
});

test('v1 migration preserves visible dishes, hidden choices, custom food, exclusions and history', () => {
  const old = { version: 1, hidden: ['m01'], favorites: ['m02'], customMeals: [{ id: 'custom-old', name: '我的家常饭', category: 'chinese', tags: ['肉肉'] }], preferences: { noRepeat: false, exclude: ['肉肉'] }, history: [{ id: 'h1', mealId: 'm02', name: '黄焖鸡米饭', time: Date.now() }] };
  const migrated = engine.cleanState(old); const mine = engine.myMeals(migrated);
  assert.equal(migrated.version, 2); assert.equal(mine.length, 36);
  assert.ok(!mine.some(x => x.name === '番茄炒蛋盖饭'));
  assert.ok(mine.some(x => x.name === '黄焖鸡米饭'));
  assert.ok(mine.some(x => x.name === '我的家常饭'));
  assert.deepEqual(migrated.preferences.exclude, ['肉类']); assert.equal(migrated.preferences.noRepeat, false);
  assert.ok(migrated.history[0].image.startsWith('/assets/'));
  const reloaded = engine.cleanState(JSON.parse(JSON.stringify(migrated)));
  assert.equal(engine.myMeals(reloaded).length, mine.length);
});

test('corrupt storage and malformed identities cannot inject catalog rows or duplicate choices', () => {
  for (const raw of [null, undefined, 'broken', [], 10]) assert.equal(engine.cleanState(raw).selectedIds.length, 24);
  const state = engine.cleanState({ version: 2, selectedIds: [meals[0].id, meals[0].id, 'no-such-id'], customMeals: [null, { id: meals[0].id, name: 'override' }, { id: 'c1', name: ' ' }], history: [{ id: 'bad', name: 'bad', time: NaN }] });
  assert.equal(state.selectedIds.length, 1); assert.equal(state.customMeals.length, 0); assert.equal(state.history.length, 0);
});

test('custom calories are optional and validated; unknown values are never invented', () => {
  const minimal = engine.validateMeal({ name: '家里的饭', category: 'rice', tags: [] });
  assert.equal(minimal.value.kcal, null); assert.equal(minimal.value.servingGrams, null); assert.equal(minimal.value.kcalPer100g, null);
  for (const kcal of ['-1', '0', '10.5', '5001', 'NaN']) assert.ok(engine.validateMeal({ name: '饭', category: 'rice', kcal }).error);
  const valid = engine.validateMeal({ name: ' 家里的饭 ', category: 'rice', kcal: '600', servingGrams: '400' });
  assert.equal(valid.value.name, '家里的饭'); assert.equal(valid.value.kcalPer100g, 150);
});

test('history snapshots survive custom edits and reload without silently dropping older records', () => {
  let state = engine.cleanState(null); const custom = { ...engine.validateMeal({ name: '私房饭', category: 'rice', kcal: '500', servingGrams: '300' }).value, id: 'custom-test' };
  state.customMeals.push(custom); state = engine.confirmMeal(state, custom, new Date(2026, 10, 30, 11).getTime());
  state.customMeals[0] = { ...custom, name: '改名的饭', kcal: 800 };
  const loaded = engine.cleanState(JSON.parse(JSON.stringify(state)));
  assert.equal(loaded.history[0].name, '私房饭'); assert.equal(loaded.history[0].kcal, 500);
  for (let i = 0; i < 105; i++) state = engine.confirmMeal(state, meals[0], new Date(2026, 10, 30, 12, i).getTime());
  assert.equal(state.history.length, 106); assert.equal(engine.cleanState(JSON.parse(JSON.stringify(state))).history.length, 106); assert.equal(engine.historyGroups(state).length, 1);
  const twoYears = engine.historyGroups({ history: [{ id: 'a', name: 'a', time: new Date(2026, 0, 1).getTime() }, { id: 'b', name: 'b', time: new Date(2025, 0, 1).getTime() }] });
  assert.equal(twoYears.length, 2);
});

function controller(failingSave = false) {
  let definition; let saved; const file = path.resolve(__dirname, '../miniprogram/pages/index/index.js'); const nativeRequire = request => require(path.resolve(path.dirname(file), request));
  const memory = new Map();
  const sandbox = { require: nativeRequire, Page: value => { definition = value; }, wx: { getStorageSync: key => memory.get(key), setStorageSync: (key, value) => { if (failingSave) throw new Error('disk full'); const copy = JSON.parse(JSON.stringify(value)); memory.set(key, copy); if (key === 'schrodingers-meal-v1') saved = copy; }, showToast: () => {}, pageScrollTo: () => {} }, setTimeout: () => 1, clearTimeout: () => {}, console };
  const storageFile = path.resolve(__dirname, '../miniprogram/utils/storage.js'); const storageModule = { exports: {} };
  vm.runInNewContext(fs.readFileSync(storageFile, 'utf8'), { ...sandbox, module: storageModule, require: request => require(path.resolve(path.dirname(storageFile), request)) });
  sandbox.require = request => request.endsWith('/storage') ? storageModule.exports : nativeRequire(request);
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  definition.data = structuredClone(definition.data); definition.setData = (patch, callback) => { Object.assign(definition.data, patch); if (callback) callback(); }; definition.onLoad();
  return { page: definition, saved: () => saved };
}

test('confirm is idempotent and a failed write never claims success', () => {
  const { page, saved } = controller(); page.data.result = meals[0]; page.acceptMeal(); page.acceptMeal();
  assert.equal(saved().history.length, 1); assert.equal(page.data.resultSaved, true); assert.ok(page.data.result);
  const failed = controller(true); failed.page.data.result = meals[0]; failed.page.acceptMeal();
  assert.equal(failed.page.data.resultSaved, false); assert.equal(failed.page._state.history.length, 0);
});

test('custom food can be edited, removed and reselected without loss; changing preferences clears stale results', () => {
  const { page, saved } = controller(); page.addMeal(); page.data.form = { name: '自家的幸福炒饭', category: 'rice', kcal: '650', tags: ['蛋奶'] }; page.saveMeal();
  const id = saved().customMeals[0].id; assert.ok(saved().selectedIds.includes(id));
  page.editMeal({ currentTarget: { dataset: { id } } }); page.data.form.name = '更新后的幸福炒饭'; page.saveMeal();
  assert.equal(saved().customMeals.length, 1); assert.equal(saved().customMeals[0].name, '更新后的幸福炒饭');
  page.removeMeal({ currentTarget: { dataset: { id } } }); assert.ok(!saved().selectedIds.includes(id)); assert.equal(saved().customMeals.length, 1);
  page.toggleMeal({ currentTarget: { dataset: { id } } }); assert.ok(saved().selectedIds.includes(id));
  page.data.result = meals[0]; page.toggleExclude({ currentTarget: { dataset: { tag: '蛋奶' } } }); assert.equal(page.data.result, null);
});

test('foundation search and batch selection act on filtered results without changing other categories', () => {
  const { page, saved } = controller(); page.data.libraryCategory = 'light'; page.data.librarySearch = '沙拉'; page.addFilteredMeals();
  const expected = engine.filterCatalog(page._state, { category: 'light', search: '沙拉' }); assert.ok(expected.length > 0);
  assert.ok(expected.every(x => saved().selectedIds.includes(x.id)));
  assert.ok(saved().selectedIds.length < meals.length);
});

test('native page files, handlers, image paths and app package remain complete', () => {
  const mini = path.resolve(__dirname, '../miniprogram'); const config = JSON.parse(fs.readFileSync(path.join(mini, 'app.json'), 'utf8'));
  for (const page of config.pages) for (const extension of ['js', 'wxml', 'wxss', 'json']) assert.ok(fs.existsSync(path.join(mini, page + '.' + extension)));
  const markup = fs.readFileSync(path.join(mini, 'pages/index/index.wxml'), 'utf8'); const { page } = controller();
  for (const match of markup.matchAll(/(?:bindtap|catchtap|bindinput)="([^"]+)"/g)) assert.equal(typeof page[match[1]], 'function', match[1]);
  for (const match of markup.matchAll(/\/assets\/([\w/-]+\.(?:png|jpg))/g)) assert.ok(fs.existsSync(path.join(mini, 'assets', match[1])), match[1]);
  assert.equal(markup.includes('两个人'), false); assert.equal(markup.includes('小提示'), false);
});

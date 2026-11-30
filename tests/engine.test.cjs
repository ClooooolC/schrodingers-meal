const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../miniprogram/utils/meal-engine');
const { meals, categories } = require('../miniprogram/data/meals');

test('starter catalog contains unique, complete meals with real categories', () => {
  assert.equal(meals.length, 36);
  assert.equal(new Set(meals.map(x => x.id)).size, meals.length);
  for (const meal of meals) {
    assert.ok(categories.some(c => c.id === meal.category && c.id !== 'all'));
    assert.ok(meal.name && meal.emoji && meal.note && meal.price && meal.color);
  }
});

test('corrupt storage falls back safely and invalid custom entries do not enter the catalog', () => {
  for (const input of [null, undefined, 'broken', [], 12]) assert.equal(engine.catalog(engine.cleanState(input)).length, 36);
  const cleaned = engine.cleanState({ customMeals: [null, { id: 'bad', name: 'bad', category: 'invalid' }, { id: 'ok', name: '我的饭', category: 'chinese' }], favorites: ['m01', 'm01', 5], history: [null, { id: 'h', name: '饭', time: NaN }], preferences: { exclude: ['辣', '辣', '未知'] } });
  assert.equal(cleaned.customMeals.length, 1);
  assert.deepEqual(cleaned.favorites, ['m01']);
  assert.deepEqual(cleaned.history, []);
  assert.deepEqual(cleaned.preferences.exclude, ['辣']);
  assert.ok(engine.catalog(cleaned).find(x => x.id === 'ok').tags);
});

test('preferences, hidden items, category, favorites and three-day exclusion compose', () => {
  const now = new Date('2026-11-30T12:00:00+08:00').getTime();
  const state = engine.cleanState(null);
  state.favorites = ['m01', 'm02', 'm04', 'm07', 'm13', 'm15'];
  state.hidden = ['m02'];
  state.preferences.exclude = ['辣', '海鲜'];
  state.history = [{ id: 'h1', mealId: 'm01', name: '番茄炒蛋盖饭', time: now - 3600000 }];
  assert.deepEqual(engine.candidates(state, { category: 'chinese', favoritesOnly: true }, now).pool.map(x => x.id), ['m04']);
  assert.deepEqual(engine.candidates(state, { category: 'noodles', favoritesOnly: true }, now).pool.map(x => x.id), ['m13']);
  state.history[0].time = now - 3 * 86400000;
  assert.ok(engine.candidates(state, { favoritesOnly: true }, now).pool.some(x => x.id === 'm01'));
});

test('no-repeat does not silently bypass preferences when no option remains', () => {
  const now = Date.now();
  const state = engine.cleanState({ favorites: ['m01'], history: [{ id: 'h', mealId: 'm01', name: '饭', time: now }] });
  assert.equal(engine.candidates(state, { favoritesOnly: true }, now).pool.length, 0);
  assert.equal(engine.choose([], null), null);
  state.preferences.noRepeat = false;
  assert.equal(engine.candidates(state, { favoritesOnly: true }, now).pool.length, 1);
});

test('reroll excludes previous meal whenever an alternative exists', () => {
  const pool = meals.slice(0, 3);
  for (const random of [() => 0, () => .5, () => .9999]) assert.notEqual(engine.choose(pool, pool[0].id, random).id, pool[0].id);
  assert.equal(engine.choose([pool[0]], pool[0].id).id, pool[0].id);
  assert.equal(engine.choose(pool, null, () => 1).id, pool[2].id);
});

test('custom meal validation accepts ordinary budgets and rejects malformed or reversed ranges', () => {
  assert.ok(engine.validateMeal({ name: ' ', category: 'chinese' }).error);
  for (const price of ['30-20', '12.5', '￥20', '1000', 'a']) assert.ok(engine.validateMeal({ name: '饭', category: 'chinese', price }).error);
  const result = engine.validateMeal({ name: ' 老婆的蛋炒饭 ', category: 'chinese', price: '20–30', tags: ['清淡', '未知'] });
  assert.equal(result.value.name, '老婆的蛋炒饭');
  assert.deepEqual(result.value.tags, ['清淡']);
  assert.equal(engine.validateMeal({ name: '饭', category: 'all' }).value, undefined);
});

test('recording preserves meal snapshots, limits storage and groups records across years correctly', () => {
  const state = engine.cleanState(null);
  for (let i = 0; i < 105; i++) Object.assign(state, engine.confirmMeal(state, meals[i % meals.length], new Date(2026, 10, 30, 12, i).getTime()));
  assert.equal(state.history.length, 100);
  assert.ok(state.history[0].name && state.history[0].emoji);
  assert.equal(engine.historyGroups(state).length, 1);
  const acrossYears = engine.cleanState({ history: [{ id: '1', name: 'a', time: new Date(2026, 0, 1).getTime() }, { id: '2', name: 'b', time: new Date(2025, 0, 1).getTime() }] });
  assert.equal(engine.historyGroups(acrossYears).length, 2);
});

function controller(failingSave = false) {
  let definition;
  let saved;
  const file = path.resolve(__dirname, '../miniprogram/pages/index/index.js');
  const nativeRequire = request => require(path.resolve(path.dirname(file), request));
  const sandbox = {
    require: nativeRequire,
    Page: value => { definition = value; },
    wx: { getStorageSync: () => null, setStorageSync: (_key, value) => { if (failingSave) throw new Error('disk full'); saved = value; }, showToast: () => {}, pageScrollTo: () => {} },
    setTimeout: () => 1, clearTimeout: () => {}, console
  };
  // Storage must share the sandbox wx object instead of Node's global scope.
  const storageFile = path.resolve(__dirname, '../miniprogram/utils/storage.js');
  const storageModule = { exports: {} };
  vm.runInNewContext(fs.readFileSync(storageFile, 'utf8'), { ...sandbox, module: storageModule, require: request => require(path.resolve(path.dirname(storageFile), request)) });
  sandbox.require = request => request.endsWith('/storage') ? storageModule.exports : nativeRequire(request);
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  definition.data = structuredClone(definition.data);
  definition.setData = patch => Object.assign(definition.data, patch);
  definition.onLoad();
  return { page: definition, saved: () => saved };
}

test('confirm action is idempotent and reloadable; a failed save never claims success', () => {
  const { page, saved } = controller();
  page.data.result = meals[0];
  page.acceptMeal(); page.acceptMeal();
  assert.equal(saved().history.length, 1);
  assert.equal(page.data.resultSaved, true);
  assert.equal(engine.cleanState(JSON.parse(JSON.stringify(saved()))).history[0].name, meals[0].name);
  const failed = controller(true);
  failed.page.data.result = meals[0]; failed.page.acceptMeal();
  assert.equal(failed.page.data.resultSaved, false);
  assert.equal(failed.page._state.history.length, 0);
});

test('custom meals can be created, edited, favorited and filtered with persistent state', () => {
  const { page, saved } = controller();
  page.addMeal();
  page.data.form = { name: '老婆的蛋炒饭', category: 'chinese', tags: ['清淡'], price: '12', emoji: '🍳' };
  page.saveMeal();
  assert.equal(saved().customMeals.length, 1);
  const id = saved().customMeals[0].id;
  page.toggleFavorite({ currentTarget: { dataset: { id } } });
  assert.ok(saved().favorites.includes(id));
  page.editMeal({ currentTarget: { dataset: { id } } });
  page.data.form.name = '老公的蛋炒饭'; page.saveMeal();
  assert.equal(saved().customMeals.length, 1);
  assert.equal(saved().customMeals[0].name, '老公的蛋炒饭');
  page.searchInput({ detail: { value: '老公' } });
  assert.equal(page.data.menu.length, 1);
  page.clearSearch(); assert.equal(page.data.menu.length, 37);
});

test('all native image references and page configuration resolve locally', () => {
  const mini = path.resolve(__dirname, '../miniprogram');
  const config = JSON.parse(fs.readFileSync(path.join(mini, 'app.json'), 'utf8'));
  for (const page of config.pages) for (const extension of ['js', 'wxml', 'wxss', 'json']) assert.ok(fs.existsSync(path.join(mini, page + '.' + extension)));
  const wxml = fs.readFileSync(path.join(mini, 'pages/index/index.wxml'), 'utf8');
  for (const match of wxml.matchAll(/\/assets\/([\w-]+\.png)/g)) assert.ok(fs.existsSync(path.join(mini, 'assets', match[1])), match[1]);
  assert.equal(wxml.includes('<br'), false, 'WXML uses native view blocks instead of HTML br tags');
});

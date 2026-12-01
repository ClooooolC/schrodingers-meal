const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../miniprogram/utils/meal-engine');
const { meals } = require('../miniprogram/data/meals');
const KEY = 'schrodingers-meal-v1';
const BACKUP = KEY + '-backup';
const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

function boot(memory = new Map(), faults = {}) {
  const module = { exports: {} }; const writes = []; const notices = [];
  const filename = path.resolve(__dirname, '../miniprogram/utils/storage.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    module, require: target => require(path.resolve(path.dirname(filename), target)),
    wx: {
      getStorageSync(key) { if (faults.read?.(key)) throw Error('read failure'); return copy(memory.get(key)); },
      setStorageSync(key, value) { if (faults.write?.(key, value)) throw Error('write failure'); writes.push(key); memory.set(key, copy(value)); },
      showToast(value) { notices.push(value.title); }
    }
  });
  return { storage: module.exports, writes, notices, memory };
}

test('reloading a new app runtime preserves the stable key, custom meals, preferences and intentional empty library', () => {
  const old = { ...engine.cleanState(null), selectedIds: [], customMeals: [{ id: 'mine', name: '私房饭', category: 'rice', kcal: 620, tags: ['蛋奶'] }], preferences: { noRepeat: false, exclude: ['辣'] } };
  const memory = new Map([[KEY, copy(old)]]); const app = boot(memory);
  const state = app.storage.load(); assert.equal(app.writes.length, 0);
  assert.equal(app.storage.save(state), true);
  const updated = boot(memory).storage.load();
  assert.equal(updated.selectedIds.length, 0); assert.equal(updated.customMeals[0].name, '私房饭');
  assert.equal(updated.customMeals[0].kcal, 620); assert.deepEqual(copy(updated.preferences), old.preferences);
  assert.equal(memory.get(BACKUP).state._localIntegrity, memory.get(KEY)._localIntegrity);
});

test('v1 migration does not write during load and is durable after the first save', () => {
  const old = { version: 1, hidden: ['m01'], customMeals: [{ id: 'mine', name: '老版私房饭', category: 'chinese' }], history: [{ id: 'h1', mealId: 'mine', name: '老版私房饭', time: 1 }], preferences: { exclude: ['肉肉'] } };
  const app = boot(new Map([[KEY, copy(old)]])); const migrated = app.storage.load();
  assert.deepEqual(app.memory.get(KEY), old); assert.equal(app.writes.length, 0);
  assert.equal(app.storage.save(migrated), true);
  const loaded = boot(app.memory).storage.load();
  assert.equal(loaded.customMeals.some(x => x.name === '老版私房饭'), true);
  assert.equal(loaded.history[0].name, '老版私房饭'); assert.deepEqual(copy(loaded.preferences.exclude), ['肉类']);
});

test('checksum corruption recovers the latest verified backup and archives the damaged original', () => {
  const app = boot(); const state = app.storage.load(); state.preferences.exclude = ['海鲜'];
  assert.equal(app.storage.save(state), true);
  app.memory.get(KEY).preferences.exclude = ['辣'];
  const damaged = copy(app.memory.get(KEY)); const restarted = boot(app.memory);
  const restored = restarted.storage.load();
  assert.deepEqual(copy(restored.preferences.exclude), ['海鲜']);
  assert.equal(restarted.storage.getStatus().readOnly, false);
  assert.deepEqual(app.memory.get(KEY + '-recovery').original, damaged);
  assert.equal(restarted.storage.save(restored), true);
});

test('temporary primary read failure displays a backup without overwriting unread data, and retry unlocks writes', () => {
  const app = boot(); assert.equal(app.storage.save(app.storage.load()), true);
  const primary = copy(app.memory.get(KEY)); const faults = { read: key => key === KEY };
  const restarted = boot(app.memory, faults); const state = restarted.storage.load();
  assert.equal(state.selectedIds.length, 24); assert.equal(restarted.storage.getStatus().readOnly, true);
  assert.equal(restarted.storage.save({ ...state, selectedIds: [] }), false);
  assert.equal(restarted.writes.length, 0); assert.deepEqual(app.memory.get(KEY), primary);
  faults.read = () => false;
  restarted.storage.load(); assert.equal(restarted.storage.getStatus().readOnly, false);
});

test('malformed data, missing primary with corrupt backup and future schema remain untouched and read-only', () => {
  for (const initial of [new Map([[KEY, '{broken']]), new Map([[BACKUP, { format: 1, state: {}, hash: 'bad' }]]), new Map([[KEY, { version: 3, selectedIds: ['future'] }]])]) {
    const before = copy([...initial]); const app = boot(initial); const state = app.storage.load();
    assert.equal(app.storage.getStatus().readOnly, true); assert.equal(app.storage.save(state), false);
    assert.deepEqual([...initial], before); assert.equal(app.writes.length, 0);
  }
});

test('write failures keep the previous primary and backup instead of reporting a saved mutation', () => {
  const initial = engine.cleanState(null);
  for (const failedKey of [KEY, BACKUP]) {
    const app = boot(new Map([[KEY, copy(initial)]]), { write: key => key === failedKey });
    const loaded = app.storage.load();
    assert.equal(app.storage.save({ ...loaded, selectedIds: [] }), false);
    assert.deepEqual(app.memory.get(KEY), initial);
    assert.equal(boot(app.memory).storage.load().selectedIds.length, 24);
  }
});

test('unconfirmed write verification locks further mutations until data can be read again', () => {
  let written = false;
  const app = boot(new Map([[KEY, engine.cleanState(null)]]), { write: key => { if (key === KEY) written = true; return false; }, read: key => key === KEY && written });
  const state = app.storage.load();
  assert.equal(app.storage.save({ ...state, selectedIds: [] }), false);
  assert.equal(app.storage.getStatus().readOnly, true); assert.ok(app.memory.get(BACKUP));
  const writes = app.writes.length; assert.equal(app.storage.save(state), false); assert.equal(app.writes.length, writes);
});

test('ordinary updates retain more than 100 meal records, and missing main data can recover from backup', () => {
  const app = boot(); let state = app.storage.load();
  for (let i = 0; i < 130; i++) state = engine.confirmMeal(state, meals[0], i + 1);
  assert.equal(app.storage.save(state), true);
  assert.equal(boot(app.memory).storage.load().history.length, 130);
  app.memory.delete(KEY);
  const restored = boot(app.memory).storage.load(); assert.equal(restored.history.length, 130);
});

test('saved meal snapshots preserve selected dishes removed by a later catalog update', () => {
  const state = engine.cleanState({ version: 2, selectedIds: ['base-retired'], customMeals: [], history: [], selectedSnapshots: [{ id: 'base-retired', name: '旧版饭库里的饭', category: 'rice', kcal: 630, servingGrams: 400, ingredients: ['米饭'] }] });
  assert.equal(engine.myMeals(state)[0].name, '旧版饭库里的饭');
  const app = boot(); app.storage.load(); assert.equal(app.storage.save(state), true);
  const restored = boot(app.memory).storage.load();
  assert.equal(engine.myMeals(restored)[0].kcal, 630); assert.equal(restored.selectedIds[0], 'base-retired');
});

test('a read exception without any backup is never treated as a fresh installation', () => {
  const primary = engine.cleanState(null); primary.selectedIds = [];
  const app = boot(new Map([[KEY, copy(primary)]]), { read: key => key === KEY });
  const state = app.storage.load(); assert.equal(app.storage.getStatus().readOnly, true);
  assert.equal(app.storage.save(state), false); assert.equal(app.writes.length, 0);
  assert.deepEqual(app.memory.get(KEY), primary);
});

test('a failed final backup refresh still retains the verified primary and previous backup', () => {
  let backupWrites = 0;
  const app = boot(new Map([[KEY, engine.cleanState(null)]]), { write: key => key === BACKUP && ++backupWrites > 1 });
  const old = app.storage.load(); assert.equal(app.storage.save({ ...old, selectedIds: [] }), true);
  assert.equal(boot(app.memory).storage.load().selectedIds.length, 0);
  assert.equal(app.memory.get(BACKUP).state.selectedIds.length, 24);
});

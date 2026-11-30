const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('native page boots through JS-only modules without Node JSON require or preview injection', () => {
  const root = path.resolve(__dirname, '../miniprogram');
  const cache = new Map();
  let page;
  const context = vm.createContext({
    console, setTimeout, clearTimeout,
    App: () => {},
    Page: definition => { page = definition; },
    wx: {
      getStorageSync: () => null,
      getWindowInfo: () => ({ statusBarHeight: 24 }),
      getMenuButtonBoundingClientRect: () => ({ top: 32, height: 32 }),
      showShareMenu: () => {}
    }
  });
  function load(request) {
    const filename = path.extname(request) ? request : request + '.js';
    assert.equal(path.extname(filename), '.js', 'Native require must resolve to a JS module: ' + filename);
    assert.ok(filename.startsWith(root + path.sep), 'Module must stay inside mini-program');
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const factory = new vm.Script('(function(module, exports, require) {\n' + fs.readFileSync(filename, 'utf8') + '\n})', { filename }).runInContext(context);
    factory(module, module.exports, target => load(path.resolve(path.dirname(filename), target)));
    return module.exports;
  }
  load(path.join(root, 'app'));
  load(path.join(root, 'pages/index/index'));
  assert.ok(page, 'Page must register successfully');
  page.setData = (patch, callback) => { Object.assign(page.data, patch); callback?.(); };
  page.onLoad();
  assert.equal(page.data.baseCount, 1428);
  assert.equal(page.data.photoCount, 250);
  assert.equal(page.data.myCount, 24);
  assert.ok(page.data.availableCount > 0);
  assert.ok(page.data.sourceLicense.includes('MIT License'));
  page.onUnload();
});

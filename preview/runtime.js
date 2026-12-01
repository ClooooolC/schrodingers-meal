// This lightweight preview renders the actual WXML/WXSS and executes the same Page
// controller and domain modules. It is a development aid, not a WeChat emulator.
const app = document.querySelector('#app');
const screen = document.querySelector('#mini-screen');
const device = document.querySelector('#device');
const rpx = value => value.replace(/(-?[\d.]+)rpx/g, 'calc($1 * var(--rpx))');
const resources = ['/app.wxss', '/pages/index/index.wxss', '/pages/index/index.wxml', '/app.json'];
const [globalCss, pageCss, wxml, configText] = await Promise.all(resources.map(async path => {
  const response = await fetch('/mini' + path);
  if (!response.ok) throw new Error('Cannot load ' + path);
  return response.text();
}));
const style = document.createElement('style');
// Reproduce the native button defaults that previously escaped browser tests.
// This remains a limited preview, not a substitute for WeChat device testing.
const nativeButtons = 'button { display: block; margin-left: auto; margin-right: auto; }';
const v2Buttons = JSON.parse(configText).style === 'v2' ? 'button:not([size="mini"]) { width: 184px; margin-left: auto; margin-right: auto; }' : '';
const nativeStyle = document.createElement('style');
nativeStyle.textContent = nativeButtons + v2Buttons;
document.head.insertBefore(nativeStyle, document.querySelector('link[rel="stylesheet"]'));
const cssTags = { page: '#app', view: 'div', text: 'span', image: 'img', 'scroll-view': 'div' };
const browserCss = (globalCss + '\n' + pageCss).replace(/(^|[\s,>+~])(page|view|text|image|scroll-view)(?=[\s,.#:[>{+~])/g, (_match, prefix, tag) => prefix + cssTags[tag]);
style.textContent = rpx(browserCss);
document.head.insertBefore(style, document.querySelector('link[rel="stylesheet"]'));
new ResizeObserver(entries => app.style.setProperty('--rpx', `${entries[0].contentRect.width / 750}px`)).observe(device);

let page;
let pendingRender = false;
let renderCallbacks = [];
const modules = new Map();
const wx = {
  getStorageSync: key => JSON.parse(localStorage.getItem(key) || 'null'),
  setStorageSync: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
  getWindowInfo: () => ({ statusBarHeight: 27 }),
  getMenuButtonBoundingClientRect: () => ({ top: 35, height: 29 }),
  pageScrollTo: options => {
    const target = options.selector ? app.querySelector(options.selector) : null;
    const top = target ? target.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop - 16 : options.scrollTop || 0;
    screen.scrollTo({ top, behavior: options.duration ? 'smooth' : 'instant' });
  },
  vibrateShort: () => {},
  setClipboardData: options => navigator.clipboard.writeText(options.data).then(() => options.success?.({})).catch(error => options.fail?.(error)),
  showToast: options => page.notify(options.title),
  showModal: options => {
    const overlay = document.createElement('div'); overlay.className = 'confirm-overlay';
    const dialog = document.createElement('div'); dialog.className = 'confirm-dialog'; dialog.role = 'alertdialog';
    const title = document.createElement('h2'); title.textContent = options.title;
    const content = document.createElement('p'); content.textContent = options.content;
    const actions = document.createElement('div'); actions.className = 'confirm-actions';
    const cancel = document.createElement('button'); cancel.textContent = '再想一下';
    const confirm = document.createElement('button'); confirm.className = 'confirm-yes'; confirm.textContent = '确定';
    const done = confirmed => { overlay.remove(); options.success?.({ confirm: confirmed, cancel: !confirmed }); };
    cancel.onclick = () => done(false); confirm.onclick = () => done(true);
    actions.append(cancel, confirm); dialog.append(title, content, actions); overlay.append(dialog); device.append(overlay); cancel.focus();
  }
};
function resolve(from, target) {
  const parts = (from.slice(0, from.lastIndexOf('/') + 1) + target).split('/'); const result = [];
  for (const part of parts) { if (part === '..') result.pop(); else if (part !== '.' && part) result.push(part); }
  return '/' + result.join('/').replace(/\.js$/, '');
}
for (const id of ['/data/catalog', '/data/legacy-meals', '/data/meals', '/utils/meal-engine', '/utils/storage', '/pages/index/index']) {
  const response = await fetch('/mini' + id + '.js');
  if (!response.ok) throw new Error('Cannot load module ' + id);
  const code = await response.text();
  const module = { exports: {} };
  const registerPage = definition => {
    page = definition;
    page.data = structuredClone(definition.data);
    page.setData = function (patch, callback) {
      Object.assign(this.data, patch);
      if (callback) renderCallbacks.push(callback);
      if (!pendingRender) { pendingRender = true; queueMicrotask(() => { pendingRender = false; render(); const callbacks = renderCallbacks; renderCallbacks = []; callbacks.forEach(fn => fn()); }); }
    };
  };
  new Function('module', 'exports', 'require', 'Page', 'App', 'wx', code)(module, module.exports, request => {
    const resolved = resolve(id, request);
    if (!modules.has(resolved)) throw new Error('Unknown module ' + resolved);
    return modules.get(resolved);
  }, registerPage, () => {}, wx);
  modules.set(id, module.exports);
}
const source = document.createElement('template');
source.innerHTML = wxml.replace(/<([\w-]+)([^<>]*?)\s*\/>/g, '<$1$2></$1>');
const tagMap = { view: 'div', text: 'span', image: 'img', 'scroll-view': 'div', input: 'input', button: 'button' };
const evaluatorCache = new Map();
function evaluate(expression, scope) {
  try {
    if (!evaluatorCache.has(expression)) evaluatorCache.set(expression, new Function('scope', `with(scope) { return (${expression}); }`));
    return evaluatorCache.get(expression)(scope);
  } catch (error) { console.error('WXML expression:', expression, error); return ''; }
}
function interpolate(text, scope) { return text.replace(/{{([\s\S]*?)}}/g, (_, expression) => { const value = evaluate(expression, scope); return value === undefined || value === null ? '' : String(value); }); }
function expressionValue(text, scope) { const exact = /^{{((?:(?!{{|}})[\s\S])*)}}$/.exec(text); return exact ? evaluate(exact[1], scope) : interpolate(text, scope); }
function renderChildren(nodes, scope, parent) {
  let branchMatched = false;
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) { const text = interpolate(node.textContent, scope); if (text.trim()) parent.append(document.createTextNode(text)); continue; }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    if (node.hasAttribute('wx:if')) {
      branchMatched = Boolean(expressionValue(node.getAttribute('wx:if'), scope));
      if (!branchMatched) continue;
    } else if (node.hasAttribute('wx:elif')) {
      if (branchMatched) continue;
      branchMatched = Boolean(expressionValue(node.getAttribute('wx:elif'), scope));
      if (!branchMatched) continue;
    } else if (node.hasAttribute('wx:else')) {
      if (branchMatched) continue;
      branchMatched = true;
    } else branchMatched = false;
    if (node.hasAttribute('wx:for')) {
      const items = expressionValue(node.getAttribute('wx:for'), scope) || [];
      items.forEach((item, index) => {
        const childScope = { ...scope, [node.getAttribute('wx:for-item') || 'item']: item, [node.getAttribute('wx:for-index') || 'index']: index };
        parent.append(renderElement(node, childScope));
      });
    } else parent.append(renderElement(node, scope));
  }
}
function renderElement(node, scope) {
  if (node.localName === 'block') { const fragment = document.createDocumentFragment(); renderChildren(node.childNodes, scope, fragment); return fragment; }
  const tag = tagMap[node.localName] || node.localName;
  const element = document.createElement(tag);
  for (const attribute of node.attributes) {
    const { name, value } = attribute;
    if (name.startsWith('wx:')) continue;
    if (name === 'bindtap' || name === 'catchtap') {
      element.addEventListener('click', event => {
        if (name === 'catchtap') event.stopPropagation();
        page[value]?.call(page, { currentTarget: { dataset: { ...element.dataset } }, detail: { value: element.value || '' }, target: event.target });
      });
      continue;
    }
    if (name === 'bindinput') {
      element.addEventListener('input', () => page[value]?.call(page, { currentTarget: { dataset: { ...element.dataset } }, detail: { value: element.value } }));
      continue;
    }
    if (name === 'mode') { element.style.objectFit = expressionValue(value, scope) === 'aspectFill' ? 'cover' : 'contain'; continue; }
    if (['enhanced', 'scroll-x', 'scroll-y', 'show-scrollbar', 'placeholder-class'].includes(name)) continue;
    const computed = expressionValue(value, scope);
    if (name === 'disabled') { element.disabled = Boolean(computed); continue; }
    if (name === 'value') { element.value = computed; continue; }
    element.setAttribute(name, name === 'style' ? rpx(String(computed)) : String(computed));
  }
  if (tag === 'button') element.type = 'button';
  if (tag === 'img') { element.alt = ''; element.draggable = false; }
  if (tag !== 'img' && tag !== 'input') renderChildren(node.childNodes, scope, element);
  return element;
}
let lastLibraryFilter = '';
function render() {
  if (!page) return;
  const active = document.activeElement;
  const inputKey = active?.tagName === 'INPUT' ? { field: active.dataset.field, className: active.className, selection: active.selectionStart } : null;
  const scrolls = new Map([...app.querySelectorAll('.category-scroll, .editor-scroll, .library-scroll')].map(el => [el.className, { left: el.scrollLeft, top: el.scrollTop }]));
  const libraryFilter = [page.data.librarySearch, page.data.libraryCategory, page.data.libraryScope].join('|');
  const fragment = document.createDocumentFragment();
  renderChildren(source.content.childNodes, page.data, fragment);
  app.replaceChildren(fragment);
  screen.style.overflowY = page.data.sheet ? 'hidden' : 'auto';
  app.querySelectorAll('.category-scroll, .editor-scroll, .library-scroll').forEach(el => {
    const saved = scrolls.get(el.className);
    if (saved) { el.scrollLeft = saved.left; el.scrollTop = el.classList.contains('library-scroll') && libraryFilter !== lastLibraryFilter ? 0 : saved.top; }
  });
  lastLibraryFilter = libraryFilter;
  if (inputKey) {
    const next = [...app.querySelectorAll('input')].find(el => inputKey.field ? el.dataset.field === inputKey.field : el.className === inputKey.className);
    if (next) { next.focus({ preventScroll: true }); try { next.setSelectionRange(inputKey.selection, inputKey.selection); } catch (error) {} }
  }
}
page.onLoad(); render();
// Exposed only in this local development preview for smoke tests.
window.__mealPreview = { page, wx, engine: modules.get('/utils/meal-engine') };
window.addEventListener('keydown', event => { if (event.key === 'Escape' && page.data.sheet) page.closeSheet(); });

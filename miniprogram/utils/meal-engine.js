const { meals, categories } = require('../data/meals');
const EMPTY_STATE = { version: 1, customMeals: [], favorites: [], hidden: [], history: [], preferences: { noRepeat: true, exclude: [] } };

function cleanState(value) {
  const raw = value && typeof value === 'object' ? value : {};
  const unique = input => [...new Set(Array.isArray(input) ? input.filter(x => typeof x === 'string') : [])];
  const customMeals = Array.isArray(raw.customMeals) ? raw.customMeals.filter(x => x && typeof x.id === 'string' && typeof x.name === 'string' && categories.some(c => c.id === x.category && c.id !== 'all')).map(x => ({ ...x, name: x.name.slice(0, 20), tags: Array.isArray(x.tags) ? x.tags.filter(t => typeof t === 'string') : [], custom: true, emoji: x.emoji || '🍽️', color: x.color || '#E8ECDF', note: x.note || '你的私藏美味，值得被宇宙选中。', price: x.price || '随心' })) : [];
  const history = Array.isArray(raw.history) ? raw.history.filter(x => x && typeof x.id === 'string' && typeof x.name === 'string' && Number.isFinite(x.time)).slice(0, 100) : [];
  return { version: 1, customMeals, favorites: unique(raw.favorites), hidden: unique(raw.hidden), history, preferences: { noRepeat: raw.preferences ? raw.preferences.noRepeat !== false : true, exclude: unique(raw.preferences && raw.preferences.exclude).filter(x => ['辣', '海鲜', '肉肉', '菌菇'].includes(x)) } };
}

function catalog(state) {
  return [...meals, ...state.customMeals].filter(x => !state.hidden.includes(x.id)).map(x => ({ ...x, favorite: state.favorites.includes(x.id), categoryName: (categories.find(c => c.id === x.category) || {}).name || '我的饭饭' }));
}

function candidates(state, options = {}, now = Date.now()) {
  let pool = catalog(state).filter(x => (!options.category || options.category === 'all' || x.category === options.category) && (!options.favoritesOnly || x.favorite));
  const excluded = state.preferences.exclude;
  pool = pool.filter(x => !x.tags.some(tag => excluded.includes(tag) || (tag === '微辣' && excluded.includes('辣'))));
  const beforeRepeat = pool.length;
  if (state.preferences.noRepeat) {
    const recent = new Set(state.history.filter(x => now - x.time < 3 * 86400000 && now >= x.time).map(x => x.mealId));
    pool = pool.filter(x => !recent.has(x.id));
  }
  return { pool, excludedRecent: beforeRepeat - pool.length };
}

function choose(pool, previousId, random = Math.random) {
  if (!pool.length) return null;
  const alternatives = pool.filter(x => x.id !== previousId);
  const eligible = alternatives.length ? alternatives : pool;
  const index = Math.min(eligible.length - 1, Math.max(0, Math.floor(random() * eligible.length)));
  return eligible[index];
}

function validateMeal(form) {
  const name = String(form.name || '').trim();
  if (!name) return { error: '给这份美味起个名字吧' };
  if (name.length > 20) return { error: '名字最多 20 个字哦' };
  if (!categories.some(x => x.id === form.category && x.id !== 'all')) return { error: '选一个饭饭分类吧' };
  const price = String(form.price || '').trim();
  if (price && !/^\d{1,3}(?:[-–]\d{1,3})?$/.test(price)) return { error: '预算填数字就好，例如 25 或 20–30' };
  if (price.includes('-') || price.includes('–')) {
    const [low, high] = price.split(/[-–]/).map(Number);
    if (low > high) return { error: '预算下限要小于上限哦' };
  }
  return { value: { name, category: form.category, emoji: form.emoji || '🍽️', price: price || '随心', note: String(form.note || '').trim().slice(0, 60) || '你的私藏美味，值得被宇宙选中。', tags: Array.isArray(form.tags) ? form.tags.filter(x => ['清淡', '素食', '微辣', '辣', '海鲜', '肉肉', '菌菇'].includes(x)) : [], color: '#E8ECDF', custom: true } };
}

function confirmMeal(state, meal, now = Date.now()) {
  return { ...state, history: [{ id: 'h' + now + '-' + Math.random().toString(36).slice(2, 7), mealId: meal.id, name: meal.name, emoji: meal.emoji, color: meal.color, time: now }, ...state.history].slice(0, 100) };
}

function dateLabel(time, now = Date.now()) {
  const date = new Date(time);
  const today = new Date(now);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diff = Math.round((start - day) / 86400000);
  return diff === 0 ? '今天' : diff === 1 ? '昨天' : `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

function historyGroups(state, now = Date.now()) {
  const groups = [];
  state.history.forEach(item => {
    const label = dateLabel(item.time, now);
    const date = new Date(item.time);
    const key = [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
    let group = groups.find(x => x.key === key);
    if (!group) { group = { key, label, items: [] }; groups.push(group); }
    group.items.push({ ...item, clock: String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0') });
  });
  return groups;
}

module.exports = { EMPTY_STATE, cleanState, catalog, candidates, choose, validateMeal, confirmMeal, historyGroups };

const { meals, categories, starterIds } = require('../data/meals');
const { meals: legacyMeals } = require('../data/legacy-meals');
const baseById = new Map(meals.map(x => [x.id, x]));
const allowedExclusions = ['辣', '海鲜', '肉类', '菌菇', '蛋奶'];
const categoryAliases = { chinese: 'rice', light: 'light', world: 'world', noodles: 'noodles' };
const nameKey = name => String(name || '').replace(/\s+/g, '');
const legacyMap = new Map(legacyMeals.map(old => { const match = meals.find(x => nameKey(x.name) === nameKey(old.name)); return [old.id, match ? match.id : 'legacy-' + old.id]; }));
const uniqueStrings = input => [...new Set(Array.isArray(input) ? input.filter(x => typeof x === 'string') : [])];
function categoryFor(id) { return categories.find(x => x.id === id) || categories.find(x => x.id === categoryAliases[id]) || categories[0]; }
function customMeal(raw) {
  const category = categoryFor(raw.category);
  const kcal = raw.kcal !== '' && raw.kcal !== null && Number.isFinite(Number(raw.kcal)) && Number(raw.kcal) > 0 && Number(raw.kcal) <= 5000 ? Math.round(Number(raw.kcal)) : null;
  const servingGrams = Number(raw.servingGrams) > 0 && Number(raw.servingGrams) <= 5000 ? Number(raw.servingGrams) : null;
  return { id: raw.id, name: raw.name.trim().slice(0, 30), category: category.id, cuisine: '我的添加', tags: uniqueStrings(raw.tags).map(x => x === '肉肉' ? '肉类' : x).filter(x => [...allowedExclusions, '素食', '清淡'].includes(x)), kcal, servingGrams, kcalPer100g: kcal && servingGrams ? Math.round(kcal / servingGrams * 100) : null, ingredients: typeof raw.ingredients === 'string' ? [raw.ingredients.slice(0, 200)] : Array.isArray(raw.ingredients) ? raw.ingredients.filter(x => typeof x === 'string').slice(0, 20) : [], note: String(raw.note || '').slice(0, 100), image: '/assets/bowl-muted.png', imageKind: 'placeholder', emoji: raw.emoji || category.emoji, color: category.color, custom: true, nutritionQuality: 'user' };
}
function cleanState(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  let customMeals = []; const seen = new Set();
  const storedCustom = raw && Array.isArray(raw.customMeals) ? raw.customMeals : [];
  const snapshots = raw && Array.isArray(raw.selectedSnapshots) ? raw.selectedSnapshots.filter(item => item && !baseById.has(item.id) && Array.isArray(raw.selectedIds) && raw.selectedIds.includes(item.id)) : [];
  for (const item of [...storedCustom, ...snapshots]) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || !item.name.trim() || baseById.has(item.id) || seen.has(item.id)) continue;
    seen.add(item.id); customMeals.push(customMeal(item));
  }
  let selectedIds;
  if (!raw) selectedIds = [...starterIds];
  else if (raw.version === 2) selectedIds = uniqueStrings(raw.selectedIds);
  else {
    const hidden = uniqueStrings(raw.hidden); const oldVisible = legacyMeals.filter(x => !hidden.includes(x.id));
    for (const item of oldVisible) { const mapped = legacyMap.get(item.id); if (!baseById.has(mapped)) customMeals.push(customMeal({ ...item, id: mapped })); }
    selectedIds = [...oldVisible.map(x => legacyMap.get(x.id)), ...customMeals.filter(x => !x.id.startsWith('legacy-') && !hidden.includes(x.id)).map(x => x.id)];
  }
  const available = new Map([...meals, ...customMeals].map(x => [x.id, x]));
  selectedIds = [...new Set(selectedIds)].filter(id => available.has(id));
  const history = (raw && Array.isArray(raw.history) ? raw.history : []).filter(x => x && typeof x.id === 'string' && typeof x.name === 'string' && Number.isFinite(x.time)).map(item => {
    const mealId = legacyMap.get(item.mealId) || item.mealId; const matching = available.get(mealId);
    return { ...item, mealId, image: matching ? matching.image : item.imageKind === 'photo' && typeof item.image === 'string' && item.image.startsWith('/assets/') ? item.image : '/assets/bowl-muted.png', imageKind: matching ? matching.imageKind : item.imageKind === 'photo' ? 'photo' : 'placeholder', kcal: Object.prototype.hasOwnProperty.call(item, 'kcal') ? item.kcal : matching ? matching.kcal : null, servingGrams: Object.prototype.hasOwnProperty.call(item, 'servingGrams') ? item.servingGrams : matching ? matching.servingGrams : null };
  });
  const preferences = raw && raw.preferences || {};
  return { version: 2, selectedIds, customMeals, history, favorites: uniqueStrings(raw && raw.favorites), preferences: { noRepeat: preferences.noRepeat !== false, exclude: uniqueStrings(preferences.exclude).map(x => x === '肉肉' ? '肉类' : x).filter(x => allowedExclusions.includes(x)) } };
}
function present(item, selectedIds) { return { ...item, categoryName: categoryFor(item.category).name, selected: selectedIds.includes(item.id), energyLabel: item.kcal ? `约 ${item.kcal} 千卡` : '热量未填写', portionLabel: item.servingGrams ? `每份 ${item.servingGrams}g` : '每份分量未填写', calorieNote: item.custom ? '用户填写' : '食谱估算' }; }
function catalog(state) { return [...meals, ...state.customMeals].map(x => present(x, state.selectedIds)); }
function myMeals(state) { const all = new Map([...meals, ...state.customMeals].map(x => [x.id, x])); return state.selectedIds.map(id => all.get(id)).filter(Boolean).map(x => present(x, state.selectedIds)); }
function prepareState(state) {
  const cleaned = cleanState(state);
  const selectedSnapshots = myMeals(cleaned).filter(item => !item.custom).map(({ id, name, category, cuisine, tags, kcal, servingGrams, ingredients }) => ({ id, name, category, cuisine, tags, kcal, servingGrams, ingredients }));
  return { ...cleaned, selectedSnapshots };
}
function filterCatalog(state, options = {}) {
  const query = String(options.search || '').trim().toLowerCase(); const list = options.scope === 'custom' ? state.customMeals : meals;
  return list.filter(x => (!options.category || options.category === 'all' || x.category === options.category) && (!query || [x.name, x.cuisine, categoryFor(x.category).name, ...x.tags, ...x.ingredients].join(' ').toLowerCase().includes(query))).sort((a, b) => Number(b.imageKind === 'photo') - Number(a.imageKind === 'photo')).map(x => present(x, state.selectedIds));
}
function candidates(state, _options = {}, now = Date.now()) {
  let pool = myMeals(state).filter(x => !x.tags.some(tag => state.preferences.exclude.includes(tag) || (tag === '微辣' && state.preferences.exclude.includes('辣')))); const beforeRepeat = pool.length;
  if (state.preferences.noRepeat) { const recent = new Set(state.history.filter(x => now - x.time < 3 * 86400000 && now >= x.time).map(x => x.mealId)); pool = pool.filter(x => !recent.has(x.id)); }
  return { pool, excludedRecent: beforeRepeat - pool.length };
}
function choose(pool, previousId, random = Math.random) { if (!pool.length) return null; const others = pool.filter(x => x.id !== previousId); const eligible = others.length ? others : pool; return eligible[Math.min(eligible.length - 1, Math.max(0, Math.floor(random() * eligible.length)))]; }
function selectMeal(state, id, selected) { if (!baseById.has(id) && !state.customMeals.some(x => x.id === id)) return state; return { ...state, selectedIds: selected ? [...new Set([...state.selectedIds, id])] : state.selectedIds.filter(x => x !== id) }; }
function validateMeal(form) {
  const name = String(form.name || '').trim();
  if (!name || name.length > 30) return { error: '菜名请填写 1–30 个字' };
  if (!categories.some(x => x.id === form.category)) return { error: '请选择菜品分类' };
  const hasKcal = form.kcal !== undefined && form.kcal !== null && String(form.kcal).trim() !== '';
  const hasWeight = form.servingGrams !== undefined && form.servingGrams !== null && String(form.servingGrams).trim() !== '';
  if (hasKcal && (!/^\d+$/.test(String(form.kcal)) || Number(form.kcal) <= 0 || Number(form.kcal) > 5000)) return { error: '热量请填写 1–5000 之间的整数（千卡）' };
  if (hasWeight && (!/^\d+$/.test(String(form.servingGrams)) || Number(form.servingGrams) <= 0 || Number(form.servingGrams) > 5000)) return { error: '分量请填写 1–5000 之间的整数（克）' };
  return { value: customMeal({ ...form, name }) };
}
function confirmMeal(state, meal, now = Date.now()) { return { ...state, history: [{ id: 'h' + now + '-' + Math.random().toString(36).slice(2, 8), mealId: meal.id, name: meal.name, image: meal.image, imageKind: meal.imageKind, emoji: meal.emoji, color: meal.color, kcal: meal.kcal, servingGrams: meal.servingGrams, time: now }, ...state.history] }; }
function historyGroups(state, now = Date.now()) {
  const today = new Date(now); const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime(); const groups = [];
  state.history.forEach(item => {
    const date = new Date(item.time); const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); const diff = Math.round((start - day) / 86400000);
    const label = diff === 0 ? '今天' : diff === 1 ? '昨天' : `${date.getFullYear() === today.getFullYear() ? '' : date.getFullYear() + ' 年 '}${date.getMonth() + 1} 月 ${date.getDate()} 日`; const key = [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
    let group = groups.find(x => x.key === key); if (!group) { group = { key, label, items: [] }; groups.push(group); }
    group.items.push({ ...item, clock: String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0'), energyLabel: item.kcal ? `约 ${item.kcal} 千卡 / 份` : '未填写热量' });
  });
  return groups;
}
module.exports = { cleanState, prepareState, catalog, myMeals, filterCatalog, candidates, choose, selectMeal, validateMeal, confirmMeal, historyGroups, present, allowedExclusions };

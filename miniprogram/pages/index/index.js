const { categories } = require('../../data/meals');
const engine = require('../../utils/meal-engine');
const storage = require('../../utils/storage');
const selectedFlags = list => list.reduce((flags, item) => { flags[item] = true; return flags; }, {});

Page({
  data: {
    tab: 'home', statusTop: 24, navHeight: 44, categories,
    category: 'all', menuCategory: 'all', favoritesOnly: false, menuFavorites: false,
    search: '', menu: [], availableCount: 0, totalCount: 0, favoriteCount: 0,
    opening: false, result: null, resultSaved: false, rerolls: 0,
    sheet: '', form: {}, formError: '', editId: '',
    formCategories: categories.filter(x => x.id !== 'all'),
    emojis: ['🍚', '🍜', '🥗', '🍕', '🍔', '🥟', '🍲', '🍱', '🥪', '🍝', '🍣', '🍳'],
    tags: ['清淡', '素食', '微辣', '辣', '海鲜', '肉肉', '菌菇'],
    exclusions: ['辣', '海鲜', '肉肉', '菌菇'], preferenceDraft: { noRepeat: true, exclude: [] },
    selectedTagLabels: {}, selectedExcludeLabels: {},
    historyGroups: [], historyCount: 0, daysCount: 0, uniqueCount: 0,
    toast: '', state: engine.cleanState(null), coupleA: '', coupleB: '', coupleResult: ''
  },
  onLoad() {
    this._state = storage.load();
    try {
      const windowInfo = wx.getWindowInfo();
      const capsule = wx.getMenuButtonBoundingClientRect();
      this.setData({ statusTop: windowInfo.statusBarHeight || 24, navHeight: capsule.height + (capsule.top - windowInfo.statusBarHeight) * 2 || 44 });
    } catch (error) { /* Preview and older base libraries use the safe defaults. */ }
    this.refresh();
    if (wx.showShareMenu) wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
  },
  onUnload() { clearTimeout(this._openingTimer); clearTimeout(this._toastTimer); },
  onShareAppMessage() { return { title: '今天吃什么？让饭饭帮你开个盒！', path: '/pages/index/index', imageUrl: '/assets/share-card.png' }; },
  onShareTimeline() { return { title: '薛定谔的饭 · 开盒之前，每一顿都有无限可能' }; },
  refresh() {
    const all = engine.catalog(this._state);
    const query = this.data.search.trim().toLowerCase();
    const menu = all.filter(x => (this.data.menuCategory === 'all' || x.category === this.data.menuCategory) && (!this.data.menuFavorites || x.favorite) && (!query || x.name.toLowerCase().includes(query) || x.tags.join('').includes(query)));
    const { pool } = engine.candidates(this._state, { category: this.data.category, favoritesOnly: this.data.favoritesOnly });
    const history = this._state.history;
    this.setData({ state: this._state, menu, totalCount: all.length, favoriteCount: all.filter(x => x.favorite).length, availableCount: pool.length, historyGroups: engine.historyGroups(this._state), historyCount: history.length, daysCount: new Set(history.map(x => new Date(x.time).toDateString())).size, uniqueCount: new Set(history.map(x => x.mealId)).size });
  },
  commit(next) { if (!storage.save(next)) return false; this._state = next; this.refresh(); return true; },
  notify(message) { clearTimeout(this._toastTimer); this.setData({ toast: message }); this._toastTimer = setTimeout(() => this.setData({ toast: '' }), 2600); },
  switchTab(event) {
    const tab = event.currentTarget.dataset.tab;
    if (this.data.opening) { clearTimeout(this._openingTimer); this.setData({ opening: false }); }
    this.setData({ tab, sheet: '' });
    this.refresh();
    wx.pageScrollTo({ scrollTop: 0, duration: 0 });
  },
  setCategory(event) { if (this.data.opening) return; this.setData({ category: event.currentTarget.dataset.id }); this.refresh(); },
  setMenuCategory(event) { this.setData({ menuCategory: event.currentTarget.dataset.id }); this.refresh(); },
  toggleHomeFavorites() { if (this.data.opening) return; this.setData({ favoritesOnly: !this.data.favoritesOnly }); this.refresh(); },
  toggleMenuFavorites() { this.setData({ menuFavorites: !this.data.menuFavorites }); this.refresh(); },
  searchInput(event) { this.setData({ search: event.detail.value }); this.refresh(); },
  clearSearch() { this.setData({ search: '' }); this.refresh(); },
  openBox() {
    if (this.data.opening) return;
    const { pool } = engine.candidates(this._state, { category: this.data.category, favoritesOnly: this.data.favoritesOnly });
    if (!pool.length) { this.notify('盒子里暂时空空的，试试放宽筛选或添加饭饭'); return; }
    const previousId = this.data.result && this.data.result.id;
    const next = engine.choose(pool, previousId);
    this.setData({ opening: true, resultSaved: false, sheet: '' });
    try { wx.vibrateShort({ type: 'light' }); } catch (error) { /* Vibration is optional. */ }
    this._openingTimer = setTimeout(() => {
      this.setData({ result: { ...next, favorite: this._state.favorites.includes(next.id) }, opening: false, sheet: 'result', rerolls: previousId ? this.data.rerolls + 1 : 0 });
    }, 900);
  },
  acceptMeal() {
    if (!this.data.result || this.data.resultSaved) return;
    if (this.commit(engine.confirmMeal(this._state, this.data.result))) {
      this.setData({ resultSaved: true }); this.notify('决定好啦！这一餐已记进小饭记 ♡');
    }
  },
  toggleFavorite(event) {
    const id = event.currentTarget.dataset.id;
    const favorites = this._state.favorites.includes(id) ? this._state.favorites.filter(x => x !== id) : [...this._state.favorites, id];
    if (this.commit({ ...this._state, favorites }) && this.data.result && this.data.result.id === id) this.setData({ result: { ...this.data.result, favorite: favorites.includes(id) } });
  },
  openPreferences() {
    const draft = { ...this._state.preferences, exclude: [...this._state.preferences.exclude] };
    this.setData({ sheet: 'preferences', preferenceDraft: draft, selectedExcludeLabels: selectedFlags(draft.exclude) });
  },
  toggleNoRepeat() { this.setData({ preferenceDraft: { ...this.data.preferenceDraft, noRepeat: !this.data.preferenceDraft.noRepeat } }); },
  toggleExclude(event) {
    const tag = event.currentTarget.dataset.tag;
    const list = this.data.preferenceDraft.exclude;
    const exclude = list.includes(tag) ? list.filter(x => x !== tag) : [...list, tag];
    this.setData({ preferenceDraft: { ...this.data.preferenceDraft, exclude }, selectedExcludeLabels: selectedFlags(exclude) });
  },
  savePreferences() { if (this.commit({ ...this._state, preferences: this.data.preferenceDraft })) { this.closeSheet(); this.notify('宇宙收到你的口味偏好啦'); } },
  closeSheet() { this.setData({ sheet: '', formError: '' }); },
  stopTap() {},
  addMeal() { this.setData({ sheet: 'editor', editId: '', form: { name: '', category: 'chinese', emoji: '🍚', price: '', note: '', tags: [] }, selectedTagLabels: {}, formError: '' }); },
  editMeal(event) {
    const meal = engine.catalog(this._state).find(x => x.id === event.currentTarget.dataset.id);
    if (!meal || !meal.custom) return;
    this.setData({ sheet: 'editor', editId: meal.id, form: { ...meal, tags: [...meal.tags], price: meal.price === '随心' ? '' : meal.price }, selectedTagLabels: selectedFlags(meal.tags), formError: '' });
  },
  formInput(event) { this.setData({ form: { ...this.data.form, [event.currentTarget.dataset.field]: event.detail.value }, formError: '' }); },
  formPick(event) { this.setData({ form: { ...this.data.form, [event.currentTarget.dataset.field]: event.currentTarget.dataset.value } }); },
  toggleFormTag(event) {
    const tag = event.currentTarget.dataset.tag;
    const tags = this.data.form.tags.includes(tag) ? this.data.form.tags.filter(x => x !== tag) : [...this.data.form.tags, tag];
    this.setData({ form: { ...this.data.form, tags }, selectedTagLabels: selectedFlags(tags) });
  },
  saveMeal() {
    const validated = engine.validateMeal(this.data.form);
    if (validated.error) { this.setData({ formError: validated.error }); return; }
    if (engine.catalog(this._state).some(x => x.name === validated.value.name && x.id !== this.data.editId)) { this.setData({ formError: '饭饭库里已经有这道美味啦' }); return; }
    const id = this.data.editId || 'custom-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const meal = { ...validated.value, id };
    const customMeals = this.data.editId ? this._state.customMeals.map(x => x.id === id ? meal : x) : [...this._state.customMeals, meal];
    if (this.commit({ ...this._state, customMeals })) { this.closeSheet(); this.notify(this.data.editId ? '这份美味已更新' : '新饭饭入库，宇宙又多一种可能！'); }
  },
  deleteMeal() {
    const id = this.data.editId;
    if (!id) return;
    wx.showModal({ title: '删除这份饭饭？', content: '用餐记录会为你保留。', confirmColor: '#54715B', success: result => {
      if (result.confirm && this.commit({ ...this._state, customMeals: this._state.customMeals.filter(x => x.id !== id), favorites: this._state.favorites.filter(x => x !== id) })) { this.closeSheet(); this.notify('这份饭饭已从菜单移走'); }
    } });
  },
  toggleHidden(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({ title: '暂时移出饭饭库？', content: '可以在「小设置」中恢复所有预设饭饭。', confirmColor: '#54715B', success: result => {
      if (result.confirm && this.commit({ ...this._state, hidden: [...this._state.hidden, id], favorites: this._state.favorites.filter(x => x !== id) })) this.notify('已移出饭饭库');
    } });
  },
  restoreMeals() { if (this.commit({ ...this._state, hidden: [] })) this.notify('预设饭饭都回来啦'); },
  openSettings() { this.setData({ sheet: 'settings' }); },
  clearHistory() {
    wx.showModal({ title: '清空小饭记？', content: '用餐记录清空后无法恢复，菜单和收藏会保留。', confirmColor: '#CF7562', success: result => {
      if (result.confirm && this.commit({ ...this._state, history: [] })) this.notify('饭记已清空，开启新的美味旅程');
    } });
  },
  removeHistory(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({ title: '删除这条饭记？', content: '只删除这一条用餐记录。', confirmColor: '#54715B', success: result => {
      if (result.confirm && this.commit({ ...this._state, history: this._state.history.filter(x => x.id !== id) })) this.notify('这条饭记已删除');
    } });
  },
  openCouple() { this.setData({ sheet: 'couple', coupleA: '', coupleB: '', coupleResult: '' }); },
  coupleInput(event) { this.setData({ [event.currentTarget.dataset.field]: event.detail.value, coupleResult: '' }); },
  decideCouple() {
    const a = this.data.coupleA.trim(); const b = this.data.coupleB.trim();
    if (!a || !b) { this.notify('两个人都写下想吃的，才好决定呀'); return; }
    this.setData({ coupleResult: Math.random() < 0.5 ? a : b });
  },
  saveCouple() {
    if (!this.data.coupleResult) return;
    const name = this.data.coupleResult;
    const existing = engine.catalog(this._state).find(x => x.name === name);
    const meal = existing || { id: 'duo-' + name, name, emoji: '🧡', color: '#F5E3D6' };
    if (this.commit(engine.confirmMeal(this._state, meal))) { this.setData({ coupleResult: '' }); this.closeSheet(); this.notify('两个人的这一餐，也记下来啦 ♡'); }
  }
});

const { meals, categories, source } = require('../../data/meals');
const engine = require('../../utils/meal-engine');
const storage = require('../../utils/storage');
const flags = list => list.reduce((map, item) => { map[item] = true; return map; }, {});
Page({
  data: {
    tab: 'home', activeSection: 'preferences', statusTop: 24, navHeight: 44, categories, sourceLicense: source.licenseText, baseCount: meals.length, photoCount: meals.filter(x => x.imageKind === 'photo').length, myCount: 0, availableCount: 0, myVisible: [], myLimit: 6, mySearch: '', myFilteredCount: 0,
    opening: false, result: null, resultSaved: false, sheet: '', toast: '', storageReadOnly: false, storageMessage: '', preferences: { noRepeat: true, exclude: [] }, exclusions: engine.allowedExclusions, excludeFlags: {}, preferenceSummary: '不限口味',
    libraryScope: 'base', libraryCategory: 'all', librarySearch: '', libraryLimit: 30, libraryItems: [], libraryCount: 0, selectedBaseCount: 0, customCount: 0,
    historyGroups: [], historyCount: 0, historyLimit: 10, daysCount: 0, detail: null, detailReturn: '', form: {}, editId: '', formError: '', formTagFlags: {}, tags: ['辣', '海鲜', '肉类', '菌菇', '蛋奶', '素食', '清淡']
  },
  onLoad() {
    this._state = storage.load();
    this.refreshStorageStatus();
    try { const info = wx.getWindowInfo(); const capsule = wx.getMenuButtonBoundingClientRect(); this.setData({ statusTop: info.statusBarHeight || 24, navHeight: capsule.height + (capsule.top - info.statusBarHeight) * 2 || 44 }); } catch (error) { /* Safe defaults. */ }
    this.refresh(); if (wx.showShareMenu) wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
  },
  onUnload() { clearTimeout(this._openingTimer); clearTimeout(this._toastTimer); },
  onShareAppMessage() { return { title: '今天吃什么？开个饭盒就知道。', path: '/pages/index/index', imageUrl: '/assets/share-card.jpg' }; },
  onShareTimeline() { return { title: '薛定谔的饭 · 今天吃什么，开盒就知道' }; },
  refresh() {
    const mine = engine.myMeals(this._state); const query = this.data.mySearch.trim(); const filteredMine = mine.filter(x => !query || [x.name, x.categoryName, x.cuisine].join(' ').includes(query));
    const library = engine.filterCatalog(this._state, { scope: this.data.libraryScope, category: this.data.libraryCategory, search: this.data.librarySearch }); const preferences = this._state.preferences;
    this.setData({ myCount: mine.length, availableCount: engine.candidates(this._state).pool.length, myVisible: filteredMine.slice(0, this.data.myLimit), myFilteredCount: filteredMine.length, preferences, excludeFlags: flags(preferences.exclude), preferenceSummary: preferences.exclude.length ? '不吃' + preferences.exclude.join('、') : '不限口味', libraryItems: library.slice(0, this.data.libraryLimit), libraryCount: library.length, selectedBaseCount: this._state.selectedIds.filter(x => x.startsWith('base-')).length, customCount: this._state.customMeals.length, historyGroups: engine.historyGroups({ history: this._state.history.slice(0, this.data.historyLimit) }), historyCount: this._state.history.length, daysCount: new Set(this._state.history.map(x => new Date(x.time).toDateString())).size });
  },
  commit(next) {
    const saved = storage.save(next); this.refreshStorageStatus();
    if (!saved) return false;
    const choiceChanged = next.selectedIds !== this._state.selectedIds || next.preferences !== this._state.preferences || next.customMeals !== this._state.customMeals;
    this._state = next;
    if (choiceChanged) this.setData({ result: null, resultSaved: false });
    this.refresh(); return true;
  },
  refreshStorageStatus() { const status = storage.getStatus(); this.setData({ storageReadOnly: status.readOnly, storageMessage: status.message }); },
  retryStorage() { this._state = storage.load(); this.refreshStorageStatus(); this.refresh(); this.setData({ result: null, resultSaved: false }); },
  notify(message) { clearTimeout(this._toastTimer); this.setData({ toast: message }); this._toastTimer = setTimeout(() => this.setData({ toast: '' }), 2200); },
  switchTab(event) {
    clearTimeout(this._openingTimer); const tab = event.currentTarget.dataset.tab || 'journal'; const section = event.currentTarget.dataset.section;
    this.setData({ tab, opening: false, sheet: '', activeSection: ['preferences', 'library', 'history'].includes(section) ? section : this.data.activeSection }); this.refresh(); this.setData({}, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  selectSection(event) {
    const section = event.currentTarget.dataset.section;
    if (!['preferences', 'library', 'history'].includes(section) || section === this.data.activeSection) return;
    this.setData({ activeSection: section }, () => wx.pageScrollTo({ scrollTop: 0, duration: 0 }));
  },
  openBox() {
    if (this.data.opening) return; const { pool } = engine.candidates(this._state);
    if (!pool.length) { this.notify(this.data.myCount ? '没有符合偏好的菜了，可调整饮食偏好' : '先把想吃的菜加入我的饭库'); return; }
    const result = engine.choose(pool, this.data.result && this.data.result.id); this.setData({ opening: true });
    try { wx.vibrateShort({ type: 'light' }); } catch (error) { /* Optional. */ }
    this._openingTimer = setTimeout(() => this.setData({ result, resultSaved: false, opening: false }), 650);
  },
  acceptMeal() { if (!this.data.result || this.data.resultSaved || this.data.opening) return; if (this.commit(engine.confirmMeal(this._state, this.data.result))) { this.setData({ resultSaved: true }); this.notify('这一餐已记下，开饭吧'); } },
  toggleExclude(event) {
    const tag = event.currentTarget.dataset.tag; if (!engine.allowedExclusions.includes(tag)) return; const current = this._state.preferences.exclude;
    this.commit({ ...this._state, preferences: { ...this._state.preferences, exclude: current.includes(tag) ? current.filter(x => x !== tag) : [...current, tag] } });
  },
  clearExclusions() {
    if (!this._state.preferences.exclude.length) return;
    this.commit({ ...this._state, preferences: { ...this._state.preferences, exclude: [] } });
  },
  toggleNoRepeat() { this.commit({ ...this._state, preferences: { ...this._state.preferences, noRepeat: !this._state.preferences.noRepeat } }); },
  openLibrary() { this.setData({ sheet: 'library', libraryScope: 'base', libraryCategory: 'all', librarySearch: '', libraryLimit: 30 }); this.refresh(); },
  closeSheet() { this.setData({ sheet: '', formError: '' }); },
  stopTap() {},
  librarySearchInput(event) { this.setData({ librarySearch: event.detail.value, libraryLimit: 30 }); this.refresh(); },
  clearLibrarySearch() { this.setData({ librarySearch: '', libraryLimit: 30 }); this.refresh(); },
  setLibraryCategory(event) { this.setData({ libraryCategory: event.currentTarget.dataset.id, libraryLimit: 30 }); this.refresh(); },
  setLibraryScope(event) { this.setData({ libraryScope: event.currentTarget.dataset.scope, libraryCategory: 'all', libraryLimit: 30 }); this.refresh(); },
  loadMoreLibrary() { this.setData({ libraryLimit: this.data.libraryLimit + 30 }); this.refresh(); },
  toggleMeal(event) { const id = event.currentTarget.dataset.id; this.commit(engine.selectMeal(this._state, id, !this._state.selectedIds.includes(id))); },
  addFilteredMeals() {
    const filtered = engine.filterCatalog(this._state, { scope: this.data.libraryScope, category: this.data.libraryCategory, search: this.data.librarySearch });
    if (this.commit({ ...this._state, selectedIds: [...new Set([...this._state.selectedIds, ...filtered.map(x => x.id)])] })) this.notify(`已加入当前筛选的 ${filtered.length} 道菜`);
  },
  removeMeal(event) { if (this.commit(engine.selectMeal(this._state, event.currentTarget.dataset.id, false))) this.notify('已移出，可在选菜时重新加入'); },
  mySearchInput(event) { this.setData({ mySearch: event.detail.value, myLimit: 6 }); this.refresh(); },
  loadMoreMine() { this.setData({ myLimit: this.data.myLimit + 12 }); this.refresh(); },
  clearMyMeals() { wx.showModal({ title: '清空我的饭库？', content: '基础库和自建菜品都会保留，之后可以重新选入。用餐记录不受影响。', confirmColor: '#1C1B19', success: result => { if (result.confirm && this.commit({ ...this._state, selectedIds: [] })) this.notify('我的饭库已清空'); } }); },
  openDetails(event) {
    const id = event.currentTarget.dataset.id || this.data.result && this.data.result.id; const meal = engine.catalog(this._state).find(x => x.id === id);
    if (meal) this.setData({ detail: meal, detailReturn: this.data.sheet === 'library' ? 'library' : '', sheet: 'detail' });
  },
  closeDetails() { this.setData({ sheet: this.data.detailReturn }); },
  openAbout() { this.setData({ sheet: 'about' }); },
  copyPhotoLink(event) {
    const credit = this.data.detail && this.data.detail.imageCredit;
    if (!credit) return;
    const data = event.currentTarget.dataset.kind === 'license' ? credit.licenseUrl : credit.sourcePage;
    wx.setClipboardData({ data, success: () => this.notify('链接已复制'), fail: () => this.notify('未能复制，请稍后重试') });
  },
  addMeal() { this.setData({ sheet: 'editor', editId: '', form: { name: '', category: 'rice', kcal: '', servingGrams: '', ingredients: '', tags: [] }, formTagFlags: {}, formError: '' }); },
  editMeal(event) {
    const meal = this._state.customMeals.find(x => x.id === event.currentTarget.dataset.id); if (!meal) return;
    this.setData({ sheet: 'editor', editId: meal.id, form: { ...meal, kcal: meal.kcal || '', servingGrams: meal.servingGrams || '', ingredients: meal.ingredients.join('；') }, formTagFlags: flags(meal.tags), formError: '' });
  },
  formInput(event) { this.setData({ form: { ...this.data.form, [event.currentTarget.dataset.field]: event.detail.value }, formError: '' }); },
  pickFormCategory(event) { this.setData({ form: { ...this.data.form, category: event.currentTarget.dataset.id } }); },
  toggleFormTag(event) { const tag = event.currentTarget.dataset.tag; const old = this.data.form.tags; const tags = old.includes(tag) ? old.filter(x => x !== tag) : [...old, tag]; this.setData({ form: { ...this.data.form, tags }, formTagFlags: flags(tags) }); },
  saveMeal() {
    const validated = engine.validateMeal(this.data.form); if (validated.error) { this.setData({ formError: validated.error }); return; }
    if (engine.catalog(this._state).some(x => x.name === validated.value.name && x.id !== this.data.editId)) { this.setData({ formError: '已有同名菜品，可以在基础库中搜索并加入' }); return; }
    const id = this.data.editId || 'custom-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7); const item = { ...validated.value, id };
    const customMeals = this.data.editId ? this._state.customMeals.map(x => x.id === id ? item : x) : [...this._state.customMeals, item]; const selectedIds = [id, ...this._state.selectedIds.filter(x => x !== id)];
    if (this.commit({ ...this._state, customMeals, selectedIds })) { this.closeSheet(); this.notify('已保存到我的饭库'); }
  },
  deleteCustomMeal() {
    const id = this.data.editId; if (!id) return;
    wx.showModal({ title: '删除这道自建菜品？', content: '菜品会被删除，已记录的用餐历史会保留。', confirmColor: '#DC2626', success: result => { if (result.confirm && this.commit({ ...this._state, customMeals: this._state.customMeals.filter(x => x.id !== id), selectedIds: this._state.selectedIds.filter(x => x !== id) })) { this.closeSheet(); this.notify('自建菜品已删除'); } } });
  },
  loadMoreHistory() { this.setData({ historyLimit: this.data.historyLimit + 20 }); this.refresh(); },
  removeHistory(event) { const id = event.currentTarget.dataset.id; wx.showModal({ title: '删除这条记录？', content: '只删除这一餐，不影响饭库。', confirmColor: '#1C1B19', success: result => { if (result.confirm) this.commit({ ...this._state, history: this._state.history.filter(x => x.id !== id) }); } }); },
  clearHistory() { wx.showModal({ title: '清空吃饭记录？', content: '记录清空后无法恢复，饭库和偏好会保留。', confirmColor: '#DC2626', success: result => { if (result.confirm && this.commit({ ...this._state, history: [] })) this.notify('吃饭记录已清空'); } }); }
});

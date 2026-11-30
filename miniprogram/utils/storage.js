const { cleanState } = require('./meal-engine');
const KEY = 'schrodingers-meal-v1';
function load() {
  try { return cleanState(wx.getStorageSync(KEY)); }
  catch (error) { return cleanState(null); }
}
function save(state) {
  try { wx.setStorageSync(KEY, state); return true; }
  catch (error) { wx.showToast({ title: '保存失败，设备空间可能不足', icon: 'none' }); return false; }
}
module.exports = { load, save, KEY };

const { cleanState, prepareState } = require('./meal-engine');
// Stable across releases: this is a data identity, not an app version number.
const KEY = 'schrodingers-meal-v1';
const BACKUP_KEY = KEY + '-backup';
const RECOVERY_KEY = KEY + '-recovery';
const clone = value => JSON.parse(JSON.stringify(value));
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const missing = value => value === undefined || value === null || value === '';
let lastGood;
let status = { readOnly: false, message: '' };

function checksum(value) {
  const text = JSON.stringify(value); let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16);
}
function valid(value) {
  if (!record(value) || ![undefined, 1, 2].includes(value.version)) return false;
  if (value.version === 2 && !Array.isArray(value.selectedIds)) return false;
  if (!['selectedIds', 'customMeals', 'history', 'preferences', 'hidden'].some(key => Object.prototype.hasOwnProperty.call(value, key))) return false;
  if (value.selectedIds && (!Array.isArray(value.selectedIds) || !value.selectedIds.every(id => typeof id === 'string'))) return false;
  if (value.customMeals && (!Array.isArray(value.customMeals) || !value.customMeals.every(item => record(item) && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim()))) return false;
  if (value.history && (!Array.isArray(value.history) || !value.history.every(item => record(item) && typeof item.id === 'string' && typeof item.name === 'string' && Number.isFinite(item.time)))) return false;
  if (value.preferences && !record(value.preferences)) return false;
  if (value._localIntegrity) {
    const { _localIntegrity, ...data } = value;
    if (_localIntegrity !== checksum(data)) return false;
  }
  return true;
}
function backup(value) { return { format: 1, savedAt: Date.now(), hash: checksum(value), state: clone(value) }; }
function readBackup(value) { return record(value) && value.format === 1 && valid(value.state) && value.hash === checksum(value.state) ? value.state : null; }
function locked(message, state) {
  status = { readOnly: true, message };
  return state ? cleanState(state) : cleanState({ version: 2, selectedIds: [], customMeals: [], history: [] });
}
function load() {
  let primary; let primaryError = false; let saved; let backupError = false;
  status = { readOnly: false, message: '' }; lastGood = undefined;
  try { primary = wx.getStorageSync(KEY); } catch (error) { primaryError = true; }
  if (record(primary) && primary.version > 2) return locked('本地数据来自较新版本，已暂停写入，请更新小程序。');
  if (!primaryError && valid(primary)) { lastGood = clone(primary); return cleanState(primary); }
  try { saved = wx.getStorageSync(BACKUP_KEY); } catch (error) { backupError = true; }
  const restored = readBackup(saved);
  if (restored) {
    lastGood = clone(restored);
    if (primaryError) return locked('本地数据暂时无法读取，当前显示备份，已暂停写入。', restored);
    if (!missing(primary)) {
      try { wx.setStorageSync(RECOVERY_KEY, { savedAt: Date.now(), original: primary }); }
      catch (error) { return locked('原数据校验异常，当前显示备份，已暂停写入。', restored); }
    }
    status.message = '已从本地备份恢复数据。';
    return cleanState(restored);
  }
  if (primaryError || backupError) return locked('本地数据暂时无法读取，已暂停写入，请重试。');
  if (!missing(primary) || !missing(saved)) return locked('本地数据校验异常，已保留原数据并暂停写入。');
  const initial = cleanState(null); lastGood = clone(initial); return initial;
}
function save(state) {
  if (!lastGood && !status.readOnly) load();
  if (status.readOnly) { wx.showToast({ title: '请先恢复读取本地数据', icon: 'none' }); return false; }
  if (!valid(state)) { wx.showToast({ title: '数据校验失败，未覆盖原数据', icon: 'none' }); return false; }
  const data = prepareState(state);
  const next = { ...data, _localIntegrity: checksum(data) };
  try {
    // Preserve a known-good state before touching the main record.
    wx.setStorageSync(BACKUP_KEY, backup(lastGood));
    wx.setStorageSync(KEY, next);
  } catch (error) {
    wx.showToast({ title: '保存失败，原数据已保留，请检查空间', icon: 'none' }); return false;
  }
  let persisted;
  try { persisted = wx.getStorageSync(KEY); } catch (error) { /* Confirm before claiming success. */ }
  if (!valid(persisted) || checksum(persisted) !== checksum(next)) {
    status = { readOnly: true, message: '保存结果暂时无法确认，备份已保留，请重新读取。' };
    wx.showToast({ title: '保存状态待确认，请重新读取', icon: 'none' }); return false;
  }
  lastGood = clone(next); status = { readOnly: false, message: '' };
  try { wx.setStorageSync(BACKUP_KEY, backup(next)); }
  catch (error) { status.message = '数据已保存，备份暂未更新。'; }
  return true;
}
function getStatus() { return { ...status }; }
module.exports = { load, save, getStatus, KEY, BACKUP_KEY, RECOVERY_KEY };

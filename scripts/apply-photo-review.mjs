import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const candidates = JSON.parse(await readFile(new URL('data-sources/photo-review-index.json', root), 'utf8'));
const prior = JSON.parse(await readFile(new URL('data-sources/photos.json', root), 'utf8'));
// Decisions refer to the saved review index and the corresponding contact sheets.
// They intentionally exclude preparation stages, packaging, screenshots, watermarked
// images, unrelated dishes and whole-table pictures that obscure the named dish.
const rejectedRecipes = new Set([3,12,13,15,16,22,24,25,26,27,28,29,30,31,32,41,51,61,66,82,88,91,97,102]);
const approvedCommons = new Set([131,134,135,139,141,144,148,150,153,158,168]);
if (candidates.length !== 171 || candidates[66].title !== '台式卤肉饭' || candidates[131].title !== '揚州炒飯 - 基隆茶餐廳') throw new Error('Review index changed; review the new contact sheets before applying decisions.');
const selected = candidates.filter((item, index) => index < 129 ? !rejectedRecipes.has(index) : approvedCommons.has(index));
const byName = new Map();
for (const item of prior) byName.set(item.names[0], { ...item, reviewStatus: 'approved', reviewNote: 'Previously reviewed matching dish photograph' });
for (const item of selected) byName.set(item.names[0], { ...item, reviewStatus: 'approved', reviewNote: 'Dish name and finished-food contact sheet manually checked', changes: 'Cropped to square and compressed' });
const approved = [...byName.values()];
const decisions = candidates.map((item, index) => ({ sourceUrl: item.sourceUrl, title: item.title, name: item.names[0], approved: index < 129 ? !rejectedRecipes.has(index) : approvedCommons.has(index), reason: index < 129 && rejectedRecipes.has(index) ? 'Preparation, packaging, screenshot, visible watermark or unsuitable whole-scene photo' : index >= 129 && !approvedCommons.has(index) ? 'Nonmatching dish, alternate candidate, whole-scene image or source not specific enough' : 'Manually verified named finished dish' }));
await writeFile(new URL('data-sources/photo-review.json', root), JSON.stringify({ reviewVersion: 1, candidateCount: candidates.length, approvedDishCount: approved.length, decisions }, null, 2));
await writeFile(new URL('data-sources/photos.json', root), JSON.stringify(approved, null, 2));
console.log(JSON.stringify({ approved: approved.length, howtocook: approved.filter(x => x.repository.includes('HowToCook')).length, commons: approved.filter(x => x.repository.includes('commons.wikimedia.org')).length }));

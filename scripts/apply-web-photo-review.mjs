import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const candidates = JSON.parse(await readFile(new URL('data-sources/photo-review-web-index.json', root), 'utf8'));
const previous = JSON.parse(await readFile(new URL('data-sources/photos.json', root), 'utf8'));
if (candidates.length !== 144 || candidates[105].names[0] !== '锅贴') throw new Error('Review index changed. Recheck contact sheets first.');
const rejected = new Set([35,40,80,92,94,96,98,100,105,132,136,139]);
const mapping = new Map(previous.map(item => [item.names[0], item]));
const decisions = [];
candidates.forEach((item, index) => {
  const approved = !rejected.has(index);
  decisions.push({ name: item.names[0], sourcePage: item.sourcePage, sourceUrl: item.sourceUrl, approved, reason: approved ? 'Recipe title and finished-food photo manually checked' : 'Preparation stage, empty frame, screenshot, obscuring text or nonmatching food' });
  if (approved) mapping.set(item.names[0], { ...item, reviewStatus: 'approved', reviewNote: 'Recipe title and finished-food contact sheet manually checked' });
});
const approved = [...mapping.values()];
await writeFile(new URL('data-sources/photos.json', root), JSON.stringify(approved, null, 2));
await writeFile(new URL('data-sources/web-photo-review.json', root), JSON.stringify({ reviewed: candidates.length, added: candidates.length - rejected.size, totalApproved: approved.length, decisions }, null, 2));
console.log(JSON.stringify({ added: candidates.length - rejected.size, total: approved.length }));

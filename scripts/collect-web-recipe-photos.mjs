import OpenCC from 'opencc-js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('miniprogram/data/catalog.json', root), 'utf8'));
const toTW = OpenCC.Converter({ from: 'cn', to: 'tw' });
const toCN = OpenCC.Converter({ from: 'tw', to: 'cn' });
const key = text => toCN(String(text)).replace(/蕃茄|西红柿/g, '番茄').replace(/鸡蛋/g, '蛋').replace(/马铃薯/g, '土豆').replace(/高丽菜/g, '包菜').replace(/鲑鱼/g, '三文鱼').replace(/鲔鱼/g, '金枪鱼').replace(/酪梨/g, '牛油果').replace(/鸡胸肉/g, '鸡胸').replace(/炊饭/g, '焖饭').replace(/水饺|饺子/g, '饺').replace(/[^\p{Script=Han}\dA-Za-z]/gu, '');
const aliases = { '猪肉白菜饺子': ['白菜猪肉水饺', '猪肉白菜水饺'], '照烧鸡腿饭': ['照烧鸡腿丼'] };
const missing = catalog.meals.filter(x => x.imageKind !== 'photo');
const starterIds = new Set(catalog.starterIds);
const selected = missing.filter(x => starterIds.has(x.id));
for (const category of catalog.categories) {
  for (const meal of missing.filter(x => x.category === category.id).slice(0, 22)) if (!selected.some(x => x.id === meal.id)) selected.push(meal);
}
const candidates = []; const failures = [];
const cache = new URL('data-sources/recipe-cache/', root);
await Promise.all([mkdir(cache, { recursive: true }), mkdir(new URL('data-sources/photo-originals/', root), { recursive: true })]);
let cursor = 0, complete = 0, blocked = 0;
const clean = text => String(text || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
async function htmlFor(url, cacheKey) {
  const file = new URL(`web-${cacheKey}.html`, cache);
  const stored = await readFile(file, 'utf8').catch(() => null);
  if (stored) return stored;
  const response = await fetch(url, { signal: AbortSignal.timeout(14000) });
  if (response.status === 429) { cursor = selected.length; throw new Error('Rate limited: stopped collection'); }
  if (response.status === 403) { blocked++; if (blocked >= 3) cursor = selected.length; throw new Error('Public page unavailable'); }
  if (!response.ok) throw new Error(`Page HTTP ${response.status}`);
  const html = await response.text(); await writeFile(file, html); return html;
}
function matches(title, meal) { const candidate = key(title); return [meal.name, ...(aliases[meal.name] || [])].some(name => candidate.includes(key(name))); }
async function collect(meal) {
  const cacheKey = createHash('sha256').update(meal.name).digest('hex').slice(0, 14);
  const url = `https://icook.tw/search/${encodeURIComponent(toTW(meal.name))}`;
  const html = await htmlFor(url, cacheKey);
  const cards = [...html.matchAll(/<a\b[^>]*class=["'][^"']*\bbrowse-recipe-link\b[^"']*["'][^>]*>[\s\S]*?<\/a>/g)].map(match => {
    const block = match[0];
    return { title: clean(block.match(/data-title=["']([^"']+)/)?.[1] || block.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1]), sourcePage: 'https://icook.tw' + block.match(/href=["'](\/recipes\/\d+)/)?.[1], sourceUrl: clean(block.match(/<img[^>]+data-src=["']([^"']+)/)?.[1]), creator: clean(block.match(/class=["']browse-username-by["'][^>]*>([\s\S]*?)<\/span>/)?.[1]) };
  }).filter(item => item.sourceUrl.startsWith('https://') && matches(item.title, meal));
  // Prefer an exact recipe name over a longer variant or an advertisement title.
  cards.sort((a, b) => Math.abs(key(a.title).length - key(meal.name).length) - Math.abs(key(b.title).length - key(meal.name).length));
  let cover = cards[0];
  if (!cover && meal.name === '照烧鸡腿饭') {
    cover = { title: '一人晚餐:::照燒雞腿飯', sourcePage: 'https://icook.tw/recipes/57272', sourceUrl: 'https://tokyo-kitchen.icook.network/uploads/recipe/cover/57272/37f4b964145c7afb.jpg', creator: '讓人欲罷不能的簡單料理' };
  }
  if (!cover) return;
  const imageResponse = await fetch(cover.sourceUrl, { signal: AbortSignal.timeout(16000) });
  if (imageResponse.status === 429) { cursor = selected.length; throw new Error('Image rate limited: stopped collection'); }
  if (!imageResponse.ok) throw new Error(`Image HTTP ${imageResponse.status}`);
  const originalFile = `data-sources/photo-originals/web-${cacheKey}.source`;
  await writeFile(new URL(originalFile, root), Buffer.from(await imageResponse.arrayBuffer()));
  candidates.push({ names: [meal.name], ...cover, repository: 'https://icook.tw', license: null, originalFile, localPath: `/assets/photos/web-${cacheKey}.jpg`, reviewStatus: 'pending', matchType: 'normalized-recipe-title', changes: 'Cropped to square and compressed' });
}
async function worker() {
  while (cursor < selected.length) {
    const meal = selected[cursor++];
    try { await collect(meal); } catch (error) { failures.push({ name: meal.name, error: error.message }); }
    complete++; if (complete % 30 === 0) console.log(`Matched ${complete}/${selected.length} recipe searches; ${candidates.length} photo candidates.`);
    await new Promise(resolve => setTimeout(resolve, 180));
  }
}
await Promise.all(Array.from({ length: 3 }, () => worker()));
candidates.sort((a, b) => catalog.meals.findIndex(x => x.name === a.names[0]) - catalog.meals.findIndex(x => x.name === b.names[0]));
await writeFile(new URL('data-sources/photo-candidates-web.json', root), JSON.stringify(candidates, null, 2));
await writeFile(new URL('data-sources/web-photo-scan-report.json', root), JSON.stringify({ searched: complete, candidates: candidates.length, failures }, null, 2));
console.log(JSON.stringify({ searched: complete, candidates: candidates.length, failures: failures.length }));

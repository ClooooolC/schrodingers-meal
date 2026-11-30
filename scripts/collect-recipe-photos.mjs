import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const rootDir = new URL('../', import.meta.url);
const index = JSON.parse(await readFile(new URL('data-sources/howtocook-recipe-index.json', rootDir), 'utf8'));
const base = `https://raw.githubusercontent.com/Anduin2017/HowToCook/${index.commit}/`;
const cache = new URL('data-sources/recipe-cache/', rootDir);
const originals = new URL('data-sources/photo-originals/', rootDir);
await Promise.all([mkdir(cache, { recursive: true }), mkdir(originals, { recursive: true })]);
async function fetchData(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(22000) });
  if (response.status === 429) throw new Error('Rate limited: stop and retry later');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}
const candidates = [];
const failures = [];
let cursor = 0, complete = 0;
async function worker() {
  while (cursor < index.matching.length) {
    const recipe = index.matching[cursor++];
    try {
      const key = createHash('sha256').update(recipe.file).digest('hex').slice(0, 14);
      const cached = new URL(key + '.md', cache);
      let text = await readFile(cached, 'utf8').catch(() => null);
      if (!text) { text = await (await fetchData(new URL(recipe.file, base))).text(); await writeFile(cached, text); }
      const images = [...text.matchAll(/!\[([^\]]*)\]\(([^)]+)\)|<img[^>]+src=["']([^"']+)["']/g)].map(m => {
        const relative = (m[2] || m[3]).replace(/\s+["'][^]*$/, '');
        let url;
        try { url = new URL(relative, new URL(recipe.file, base)); } catch { return null; }
        if (url.hostname !== 'raw.githubusercontent.com' || !url.pathname.toLowerCase().startsWith('/anduin2017/howtocook/') || !/\.(jpe?g|png|webp)$/i.test(url.pathname)) return null;
        const alt = m[1] || '';
        const score = /成品|完成|finished|final|result/i.test(alt + relative) ? 100 : m.index < text.search(/\n##[^\n]*(?:必备|原料|步骤|操作|准备)/) ? 80 : 20;
        return { url: url.href, alt, score, position: m.index };
      }).filter(Boolean).sort((a, b) => b.score - a.score || b.position - a.position);
      if (images.length) {
        const cover = images[0];
        const originalFile = `data-sources/photo-originals/htc-${key}.source`;
        const bytes = Buffer.from(await (await fetchData(cover.url)).arrayBuffer());
        if (bytes.length > 25 * 1024 * 1024) throw new Error('Image exceeds source-size limit');
        await writeFile(new URL(originalFile, rootDir), bytes);
        candidates.push({ names: [recipe.name], title: recipe.name, repository: 'https://github.com/Anduin2017/HowToCook', commit: index.commit, license: 'Unlicense', recipePath: recipe.file, sourceUrl: cover.url, originalFile, localPath: `/assets/photos/htc-${key}.jpg`, coverHint: cover.alt, reviewStatus: 'pending' });
      }
    } catch (error) { failures.push({ name: recipe.name, error: error.message }); }
    complete++;
    if (complete % 40 === 0) console.log(`Inspected ${complete}/${index.matching.length}; found ${candidates.length} photo candidates.`);
  }
}
await Promise.all(Array.from({ length: 5 }, () => worker()));
candidates.sort((a, b) => a.recipePath.localeCompare(b.recipePath));
await writeFile(new URL('data-sources/photo-candidates.json', rootDir), JSON.stringify(candidates, null, 2));
await writeFile(new URL('data-sources/photo-scan-report.json', rootDir), JSON.stringify({ recipesChecked: complete, candidates: candidates.length, failures }, null, 2));
console.log(JSON.stringify({ recipesChecked: complete, candidates: candidates.length, failures: failures.length }));

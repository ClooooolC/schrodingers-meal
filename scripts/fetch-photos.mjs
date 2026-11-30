// Re-download the reviewed photographs without changing the approved manifest.
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('data-sources/photos.json', root), 'utf8'));
await mkdir(new URL('data-sources/photo-originals/', root), { recursive: true });
let cursor = 0, complete = 0; const failures = [];
async function worker() {
  while (cursor < manifest.length) {
    const item = manifest[cursor++];
    try {
      if (!/^data-sources\/photo-originals\/[a-z0-9-]+\.source$/.test(item.originalFile)) throw new Error('Unexpected cache path');
      const file = new URL(item.originalFile, root);
      const exists = await stat(file).then(x => x.size > 0).catch(() => false);
      if (!exists) {
        const url = new URL(item.sourceUrl); if (url.protocol !== 'https:') throw new Error('Source must use HTTPS');
        const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
        if (response.status === 429) { cursor = manifest.length; throw new Error('Rate limited; retry later'); }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await writeFile(file, Buffer.from(await response.arrayBuffer()));
      }
    } catch (error) { failures.push({ name: item.names[0], error: error.message }); }
    complete++; if (complete % 30 === 0) console.log(`Photo cache: ${complete}/${manifest.length}`);
  }
}
await Promise.all(Array.from({ length: 3 }, () => worker()));
console.log(JSON.stringify({ processed: complete, approved: manifest.length, failures }));
if (failures.length) process.exitCode = 1;

import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const mini = new URL('../miniprogram/', import.meta.url);
async function filesIn(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    files.push(...(entry.isDirectory() ? await filesIn(url) : [url]));
  }
  return files;
}

export async function referencedAssets() {
  const sources = [...await filesIn(mini), ...await filesIn(new URL('../preview/', import.meta.url))];
  const references = new Set();
  for (const source of sources.filter(url => /\.(js|json|wxml|wxss|css|html)$/.test(url.pathname))) {
    const text = await readFile(source, 'utf8');
    for (const match of text.matchAll(/\/assets\/[\w/.-]+\.(?:png|jpe?g|webp|svg)/g)) references.add(match[0]);
  }
  return references;
}

export async function packageReport() {
  const references = await referencedAssets();
  const entries = await Promise.all((await filesIn(mini)).map(async url => ({
    path: '/' + fileURLToPath(url).slice(fileURLToPath(mini).length).replaceAll('\\', '/'),
    bytes: (await stat(url)).size
  })));
  const media = entries.filter(entry => /\.(png|jpe?g|webp|svg|mp3|wav|mp4)$/i.test(entry.path));
  return {
    sourceBytes: entries.reduce((sum, entry) => sum + entry.bytes, 0),
    sourceBudgetBytes: 1_500_000,
    mediaBytes: media.reduce((sum, entry) => sum + entry.bytes, 0),
    mediaAdviceBytes: 200_000,
    largestMediaBytes: Math.max(0, ...media.map(entry => entry.bytes)),
    unusedImages: media.filter(entry => entry.path.startsWith('/assets/') && !references.has(entry.path)).map(entry => entry.path)
  };
}

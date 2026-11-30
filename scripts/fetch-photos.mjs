import { mkdir, writeFile } from 'node:fs/promises';
const repository = 'https://github.com/Anduin2017/HowToCook';
const commit = '58c1b9af7900a9489c340bca39ef94a9a62314b1';
const root = `https://raw.githubusercontent.com/Anduin2017/HowToCook/${commit}/`;
async function read(file) {
  const response = await fetch(new URL(file, root));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.text();
}
const [readme, license] = await Promise.all([read('README.md'), read('LICENSE')]);
if (!license.includes('public domain') || !license.includes('unlicense.org')) throw new Error('Unexpected image-source license');
await writeFile(new URL('../data-sources/howtocook-license.txt', import.meta.url), license);
const targets = [
  ['番茄炒蛋', '西红柿炒鸡蛋'], ['红烧肉'], ['宫保鸡丁'], ['可乐鸡翅'], ['糖醋排骨'], ['鱼香肉丝'], ['蒜蓉西兰花', '清炒西兰花'], ['蛋炒饭'], ['葱油拌面'], ['麻婆豆腐'], ['回锅肉'], ['手撕包菜'], ['凉拌黄瓜', '拍黄瓜'], ['地三鲜'], ['清蒸鲈鱼'], ['土豆炖牛肉'], ['西红柿炖牛腩'], ['油焖大虾']
];
const links = [...readme.matchAll(/\[([^\]]+)\]\(([^)]+\.md)\)/g)].map(match => ({ name: match[1], file: match[2].replace(/^\.\//, '') }));
const originalDir = new URL('../data-sources/photo-originals/', import.meta.url);
await mkdir(originalDir, { recursive: true });
const results = await Promise.allSettled(targets.map(async (names, index) => {
  const link = links.find(x => names.includes(x.name));
  if (!link) return null;
  const markdown = await read(link.file);
  const images = [...markdown.matchAll(/!\[[^\]]*\]\(([^)]+)\)|<img[^>]+src=["']([^"']+)["']/g)].map(x => x[1] || x[2]);
  const relative = images.find(x => !x.startsWith('http') && /\.(jpe?g|png|webp)$/i.test(x));
  if (!relative) return null;
  const imageUrl = new URL(relative, new URL(link.file, root));
  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error(`Image ${link.name}: ${response.status}`);
  const filename = `dish-${index + 1}`;
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(new URL(filename + '.source', originalDir), bytes);
  return { names, title: link.name, repository, commit, license: 'Unlicense', recipePath: link.file, sourceUrl: imageUrl.href, originalFile: 'data-sources/photo-originals/' + filename + '.source', localPath: '/assets/photos/' + filename + '.jpg' };
}));
const photos = results.filter(x => x.status === 'fulfilled' && x.value).map(x => x.value);
console.log(JSON.stringify({ photos: photos.map(x => x.title), errors: results.filter(x => x.status === 'rejected').map(x => x.reason.message) }));
await writeFile(new URL('../data-sources/photos.json', import.meta.url), JSON.stringify(photos, null, 2));

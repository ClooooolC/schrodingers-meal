import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const queries = [
  ['蛋炒饭', '"egg fried rice"'], ['扬州炒饭', '"Yangzhou fried rice"'], ['牛肉炒饭', '"beef fried rice"'],
  ['番茄鸡蛋面', '"tomato egg noodles"'], ['葱油拌面', '"scallion oil noodles"'], ['炸酱面', '"zhajiangmian"'],
  ['兰州牛肉面', '"Lanzhou beef noodles"'], ['热干面', '"reganmian"'], ['担担面', '"dandan noodles"'],
  ['韩式拌饭', '"bibimbap"'], ['鸡蛋三明治', '"egg sandwich"'], ['虾仁炒饭', '"shrimp fried rice"'],
  ['香煎牛排配土豆', '"steak" "potatoes"'], ['金枪鱼意面', '"tuna pasta"'], ['照烧鸡腿饭', '"teriyaki chicken" "rice"']
];
const catalog = JSON.parse(await readFile(new URL('miniprogram/data/catalog.json', root), 'utf8'));
const onlyName = process.argv[2];
const output = onlyName ? JSON.parse(await readFile(new URL('data-sources/photo-candidates-commons.json', root), 'utf8').catch(() => '[]')).filter(x => !x.names.includes(onlyName)) : [];
const errors = [];
const clean = text => String(text || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).trim();
await mkdir(new URL('data-sources/photo-originals/', root), { recursive: true });
const agent = 'SchrodingersMeal/1.0 (food photo attribution; https://github.com/ClooooolC/schrodingers-meal)';
for (const [name, query] of queries) {
  if (onlyName && name !== onlyName) continue;
  if (!catalog.meals.some(x => x.name === name)) continue;
  try {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.search = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: query + ' filetype:bitmap', gsrnamespace: '6', gsrlimit: '3', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '320' });
    const response = await fetch(url, { headers: { 'User-Agent': agent }, signal: AbortSignal.timeout(25000) });
    if (response.status === 429) { errors.push({ name, error: 'Rate limited; stopping Commons requests.' }); break; }
    if (!response.ok) throw new Error(`Commons API ${response.status}`);
    const result = await response.json();
    const pages = Object.values(result.query?.pages || {}).sort((a, b) => a.index - b.index);
    let found = 0;
    for (const page of pages) {
      const info = page.imageinfo?.[0]; const meta = info?.extmetadata;
      const license = clean(meta?.LicenseShortName?.value);
      if (!info || !/^(CC BY(?:-SA)? [\d.]+|CC0|Public domain)/i.test(license)) continue;
      const sourceUrl = info.thumburl || info.url;
      const key = createHash('sha256').update(info.descriptionurl).digest('hex').slice(0, 14);
      const originalFile = `data-sources/photo-originals/commons-${key}.source`;
      const imageResponse = await fetch(sourceUrl, { headers: { 'User-Agent': agent }, signal: AbortSignal.timeout(25000) });
      if (imageResponse.status === 429) { errors.push({ name, error: 'Thumbnail rate limited.' }); break; }
      if (!imageResponse.ok) continue;
      await writeFile(new URL(originalFile, root), Buffer.from(await imageResponse.arrayBuffer()));
      output.push({ names: [name], title: clean(meta.ObjectName?.value) || page.title, repository: 'https://commons.wikimedia.org', license, licenseUrl: clean(meta.LicenseUrl?.value), creator: clean(meta.Artist?.value) || 'See source file page', sourcePage: info.descriptionurl, sourceUrl, originalFile, localPath: `/assets/photos/commons-${key}.jpg`, changes: 'Cropped to square and compressed', reviewStatus: 'pending' });
      found++;
    }
    console.log(`${name}: ${found} review candidates`);
  } catch (error) { errors.push({ name, error: error.message }); }
}
await writeFile(new URL('data-sources/photo-candidates-commons.json', root), JSON.stringify(output, null, 2));
await writeFile(new URL('data-sources/commons-scan-report.json', root), JSON.stringify({ candidates: output.length, errors }, null, 2));
console.log(JSON.stringify({ candidates: output.length, errors }));

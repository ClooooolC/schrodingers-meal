import { Resvg } from '@resvg/resvg-js';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { renderBrand } from './render-brand.mjs';
import { referencedAssets } from './package-assets.mjs';
const assetDir = new URL('../miniprogram/assets/', import.meta.url);
await mkdir(assetDir, { recursive: true });
await renderBrand();
const references = await referencedAssets();
const paths = {
  bowl: '<path d="M4 12h24c-1 9.5-6 14.5-12 14.5S5 21.5 4 12Z"/><path d="M9.5 28.5h13M10.5 4.5v3M16 3v4.5M21.5 4.5v3"/>',
  box: '<path d="m4.5 11.5 11.5 4.2 11.5-4.2L16 6.8 4.5 11.5Zm0 0v12.8L16 29l11.5-4.7V11.5M16 15.7V29M10.5 3.5l1.8 2.8m9.2-2.8-1.8 2.8"/>',
  book: '<path d="M5 5.5h8.5c2.8 0 4.5 1.7 4.5 4.2V28c0-2.5-1.8-3.8-4.8-3.8H5V5.5Zm22 0h-6.5c-2.8 0-4.5 1.7-4.5 4.2m0 18.3c0-2.5 1.8-3.8 4.8-3.8H27V5.5M9.5 11.5h4.5m-4.5 5h4.5m6.5-5h2.8m-2.8 5h2.8"/>',
  heart: '<path d="M16 28S3 21 3 12C3 3 14 2 16 9c2-7 13-6 13 3 0 9-13 16-13 16Z"/>',
  dice: '<rect x="4" y="4" width="24" height="24" rx="7"/><path d="M11 11h.01M21 11h.01M16 16h.01M11 21h.01M21 21h.01" stroke-width="4"/>',
  sliders: '<path d="M5 8h6m9 0h7M5 24h14m7 0h1M11 4.5v7M20 20.5v7M5 16h15m6 0h1M20 12.5v7"/>',
  arrow: '<path d="M5 16h22m-8-8 8 8-8 8"/>',
  plus: '<path d="M16 6.5v19M6.5 16h19"/>',
  close: '<path d="m8.5 8.5 15 15m0-15-15 15"/>',
  search: '<circle cx="14" cy="14" r="8.5"/><path d="m20.5 20.5 6.5 6.5"/>',
  refresh: '<path d="M26.5 12.5A11.5 11.5 0 1 0 26.5 21M26.5 5v7.5H19"/>',
  check: '<path d="m6.5 16.5 6.5 6.5 12.5-13"/>',
  settings: '<path d="m12 4-1 4-4 1-3 5 3 3-1 5 5 3 4-2 4 2 5-3-1-5 3-3-3-5-4-1-1-4h-6Z"/><circle cx="15" cy="15" r="5"/>',
  trash: '<path d="M6 9h20M12 9V5h8v4M9 9l1 19h12l1-19M13 14v9m6-9v9"/>',
  edit: '<path d="m6 22-1 6 6-1L27 11l-5-5L6 22Zm13-13 5 5"/>',
  people: '<circle cx="11" cy="10" r="5"/><path d="M2 27v-2c0-6 18-6 18 0v2M23 5c8 0 8 10 0 10m2 5c6 1 6 4 6 7"/>',
  spark: '<path d="m16 3.5 3.6 8.9 8.9 3.6-8.9 3.6-3.6 8.9-3.6-8.9-8.9-3.6 8.9-3.6 3.6-8.9Z"/>'
};
for (const [name, path] of Object.entries(paths)) {
  for (const [suffix, color] of [['', '#1C1B19'], ['-light', '#FFFFFF'], ['-muted', '#9A948A'], ['-coral', '#EA580C']]) {
    const filename = `${name}${suffix}.png`;
    if (!references.has('/assets/' + filename)) {
      await rm(new URL(filename, assetDir), { force: true });
      continue;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
    await writeFile(new URL(filename, assetDir), new Resvg(svg).render().asPng());
  }
}
// The old category artwork is no longer referenced by the runtime or migrations.
// Remove only these known generated files, preserving any referenced asset.
for (const category of ['rice', 'noodles', 'pastry', 'meat', 'vegetable', 'seafood', 'soup', 'breakfast', 'light', 'world', 'snack', 'dessert']) {
  const filename = `food/${category}.png`;
  if (!references.has('/assets/' + filename)) await rm(new URL(filename, assetDir), { force: true });
}
console.log('Rendered selected brand artwork and referenced interface icons; removed unused generated assets.');

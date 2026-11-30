import { Resvg } from '@resvg/resvg-js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const assetDir = new URL('../miniprogram/assets/', import.meta.url);
await mkdir(assetDir, { recursive: true });
const mascot = await readFile(new URL('fanfan.svg', assetDir), 'utf8');
await writeFile(new URL('fanfan.png', assetDir), new Resvg(mascot, { fitTo: { mode: 'width', value: 1200 } }).render().asPng());
const mascotBody = mascot.replace(/<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const appIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" rx="54" fill="#E8EDDE"/><svg x="0" y="0" width="256" height="256" viewBox="215 125 365 365">${mascotBody}</svg></svg>`;
await writeFile(new URL('brand-icon.png', assetDir), new Resvg(appIcon).render().asPng());
const shareCard = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="800" viewBox="0 0 1000 800"><rect width="1000" height="800" fill="#FAF9F5"/><rect x="45" y="45" width="910" height="710" rx="45" fill="#E8EDDE"/><svg x="25" y="40" width="950" height="690" viewBox="0 0 800 580">${mascotBody}</svg></svg>`;
await writeFile(new URL('share-card.png', assetDir), new Resvg(shareCard).render().asPng());
const paths = {
  bowl: '<path d="M4 11h24c-1 10-6 15-12 15S5 21 4 11Z"/><path d="M9 28h14M10 3v3m6-4v4m6-3v3"/>',
  box: '<path d="m4 12 12 4 12-4-12-5-12 5Zm0 0v13l12 5 12-5V12M16 16v14M10 3l2 3m10-3-2 3"/>',
  book: '<path d="M5 5h9c3 0 4 2 4 4v20c0-3-2-4-5-4H5V5Zm24 0h-7c-3 0-4 2-4 4m0 20c0-3 2-4 5-4h6V5M9 11h5m-5 5h5m8-5h3m-3 5h3"/>',
  heart: '<path d="M16 28S3 21 3 12C3 3 14 2 16 9c2-7 13-6 13 3 0 9-13 16-13 16Z"/>',
  dice: '<rect x="4" y="4" width="24" height="24" rx="7"/><path d="M11 11h.01M21 11h.01M16 16h.01M11 21h.01M21 21h.01" stroke-width="4"/>',
  sliders: '<path d="M5 8h7m8 0h7M5 24h15m6 0h1M12 4v8m8 8v8M5 16h16m5 0h1M21 12v8"/>',
  arrow: '<path d="M5 16h22m-8-8 8 8-8 8"/>',
  plus: '<path d="M16 6v20M6 16h20"/>',
  close: '<path d="m8 8 16 16M24 8 8 24"/>',
  search: '<circle cx="14" cy="14" r="9"/><path d="m21 21 7 7"/>',
  refresh: '<path d="M27 12A12 12 0 1 0 27 22M27 4v8h-8"/>',
  check: '<path d="m6 16 7 7L27 9"/>',
  settings: '<path d="m12 4-1 4-4 1-3 5 3 3-1 5 5 3 4-2 4 2 5-3-1-5 3-3-3-5-4-1-1-4h-6Z"/><circle cx="15" cy="15" r="5"/>',
  trash: '<path d="M6 9h20M12 9V5h8v4M9 9l1 19h12l1-19M13 14v9m6-9v9"/>',
  edit: '<path d="m6 22-1 6 6-1L27 11l-5-5L6 22Zm13-13 5 5"/>',
  people: '<circle cx="11" cy="10" r="5"/><path d="M2 27v-2c0-6 18-6 18 0v2M23 5c8 0 8 10 0 10m2 5c6 1 6 4 6 7"/>',
  spark: '<path d="m16 3 4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Z"/>'
};
for (const [name, path] of Object.entries(paths)) {
  for (const [suffix, color] of [['', '#43513D'], ['-light', '#FFFFFF'], ['-muted', '#8C9387'], ['-coral', '#C77762']]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
    await writeFile(new URL(`${name}${suffix}.png`, assetDir), new Resvg(svg).render().asPng());
  }
}
console.log('Rendered mascot, app icon, share card and local interface icons.');

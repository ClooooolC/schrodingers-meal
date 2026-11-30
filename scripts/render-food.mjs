import { Resvg } from '@resvg/resvg-js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const assets = new URL('../miniprogram/assets/', import.meta.url);
await mkdir(new URL('food/', assets), { recursive: true });
const plate = '<ellipse cx="182" cy="214" rx="124" ry="16" fill="#34482C" opacity=".08"/><ellipse cx="180" cy="151" rx="135" ry="78" fill="#FDFCF6" stroke="#D9DDD0" stroke-width="3"/><ellipse cx="180" cy="149" rx="113" ry="59" fill="#F0EFE5"/>';
const bowl = '<ellipse cx="180" cy="220" rx="90" ry="11" fill="#34482C" opacity=".09"/><path d="M74 130h212c-11 72-41 91-106 91s-95-19-106-91" fill="#DEE5D5" stroke="#778A6A" stroke-width="3"/><ellipse cx="180" cy="130" rx="106" ry="43" fill="#FFFCF0" stroke="#778A6A" stroke-width="3"/>';
const broccoli = '<g fill="#8BA768" stroke="#739057" stroke-width="2"><circle cx="115" cy="112" r="22"/><circle cx="138" cy="106" r="22"/><circle cx="127" cy="127" r="22"/></g><path d="m128 136 2 23" stroke="#A5B87E" stroke-width="10" stroke-linecap="round"/>';
const tomato = '<circle cx="243" cy="145" r="23" fill="#D68A70"/><path d="m237 121 6 8 7-8m-7 8-10 2m10-2 10 3" stroke="#7E9A67" stroke-width="4" stroke-linecap="round"/>';
const leaf = '<path d="M107 155c-39-48-3-75 20-47 21-37 58-12 37 18 29-9 46 21 15 39-31 17-48 16-72-10" fill="#A5B881"/>';
const chunks = Array.from({ length: 10 }, (_, i) => `<rect x="${100 + (i % 5) * 31}" y="${100 + Math.floor(i / 5) * 35}" width="35" height="29" rx="9" transform="rotate(${i % 2 ? -13 : 12} ${115 + (i % 5) * 31} ${115 + Math.floor(i / 5) * 35})" fill="${['#BE875D','#C99B70','#D4A47A'][i % 3]}" stroke="#AA7A55" stroke-width="2"/>`).join('');
const noodles = '<g fill="none" stroke="#D8B86F" stroke-width="8" stroke-linecap="round"><path d="M110 123c70-65 157 24 78 33-83 10-123-49-44-57 69-7 129 49 42 48-82-1-88-32-28-36 66-4 88 36 28 57"/><path d="M129 140c-1 32 93 41 119 3"/></g>';
const art = {
  rice: bowl + '<path d="M95 122c10-62 145-75 174 0" fill="#FEFDF5" stroke="#E4E2D4" stroke-width="2"/>' + broccoli + '<g transform="translate(34 3)">' + chunks + '</g><path d="m155 101 26 11m-12 16 33 8" stroke="#F1D6A3" stroke-width="3"/>',
  noodles: bowl + noodles + '<path d="m212 102 25 14m-95 34 16 6" stroke="#7F9B65" stroke-width="5" stroke-linecap="round"/><ellipse cx="234" cy="107" rx="24" ry="19" fill="#FFF9E8" stroke="#E0D9BB" stroke-width="2"/><ellipse cx="234" cy="107" rx="11" ry="10" fill="#E2B66C"/>',
  pastry: plate + [0,1,2,3,4].map(i => `<g transform="translate(${85 + (i % 3) * 68} ${92 + Math.floor(i / 3) * 54}) rotate(${i % 2 ? 12 : -9})"><path d="M0 28C-1-16 62-16 64 28c-15 19-51 18-64 0" fill="#F5E7C9" stroke="#B9AA8A" stroke-width="2.5"/><path d="m11 17 6 12m8-17 4 17m10-16-1 17m13-12-4 12" stroke="#D5C5A3" stroke-width="2"/></g>`).join(''),
  meat: plate + '<ellipse cx="180" cy="151" rx="100" ry="46" fill="#D9B38B"/>' + chunks + '<path d="m131 110 14 15m54 15 24-17m-49 40 13-12" stroke="#8FA070" stroke-width="5" stroke-linecap="round"/>',
  vegetable: plate + leaf + broccoli + tomato + '<g fill="#E6D9B6" stroke="#C7B996" stroke-width="2"><rect x="168" y="112" width="31" height="29" rx="5" transform="rotate(-12 180 125)"/><rect x="172" y="151" width="31" height="29" rx="5" transform="rotate(10 185 165)"/></g>',
  seafood: plate + '<path d="m92 146-25-34v67l25-28c61 65 147 33 174-3-35-44-119-62-174-2" fill="#A8B7AE" stroke="#6F8478" stroke-width="3"/><path d="m160 109 20-20 22 23m-32 64 21 21 19-22" fill="#8FA49C"/><path d="M221 120c-13 17-13 36 0 52" stroke="#7A8F83" stroke-width="3"/><circle cx="243" cy="141" r="4" fill="#53685A"/><path d="m143 129-10 30m37-30-10 30m36-30-10 30" stroke="#DCE4D5" stroke-width="4"/><circle cx="267" cy="99" r="18" fill="#E5CD8A" stroke="#FAEDBB" stroke-width="5"/>',
  soup: bowl + '<ellipse cx="180" cy="130" rx="97" ry="34" fill="#DCC69A"/><g fill="#FCF8E9"><rect x="124" y="112" width="27" height="17" rx="4"/><rect x="178" y="132" width="23" height="16" rx="4"/><rect x="214" y="112" width="21" height="17" rx="4"/></g><path d="m145 143 17-7m38-23 10-8m17 38 13-7" stroke="#8BA16E" stroke-width="5" stroke-linecap="round"/>',
  breakfast: plate + '<ellipse cx="143" cy="140" rx="61" ry="43" fill="#FAF7EB" stroke="#E2DBC8" stroke-width="2"/><ellipse cx="147" cy="139" rx="25" ry="24" fill="#E3B56A"/><path d="m214 92 51 20-15 68-54-18z" fill="#D9B889" stroke="#B1976B" stroke-width="3"/><path d="m217 103 36 15-13 46-33-11z" fill="#EDDAAE"/>',
  light: plate + leaf + '<g transform="translate(76 17)">' + leaf + '</g>' + tomato + '<path d="M143 176c-52-44 10-87 47-26l-13 32z" fill="#D6D9A0" stroke="#89A16F" stroke-width="5"/><ellipse cx="164" cy="158" rx="14" ry="16" fill="#AB8B5C"/>',
  world: plate + noodles + '<path d="M117 120c20-30 90-18 115 13-40 24-88 18-115-13" fill="#C98B6B" opacity=".8"/><path d="m186 104 13 6m-64 33 15 4m45 12 17-3" stroke="#F5E3B9" stroke-width="4"/><path d="M177 99c-18-24 12-26 15-9 15-13 31 8 4 15" fill="#849C68"/>',
  snack: plate + '<path d="m100 151 60-62 66 69z" fill="#E5C489" stroke="#B49A69" stroke-width="3"/><path d="m138 150 59-62 65 70z" fill="#ECD49D" stroke="#B49A69" stroke-width="3"/><path d="m123 145 28-29m34 29 13-13" stroke="#D3AB6D" stroke-width="4" stroke-linecap="round"/>' + '<g transform="translate(-18 22) scale(.8)">' + tomato + '</g>',
  dessert: plate + '<path d="m110 123 83-44 59 51-71 53z" fill="#FAE9CC" stroke="#D9BF98" stroke-width="2"/><path d="m110 123 71 36 71-29v42l-71 35-71-39z" fill="#E5C8A5" stroke="#D2B38D" stroke-width="2"/><path d="m110 141 71 35 71-30v10l-71 33-71-35z" fill="#C89581"/><path d="M179 119c-27-26-15-48 4-35 19-16 36 4 14 33z" fill="#CB8875"/><path d="m179 83 5-12 9 11" stroke="#93A372" stroke-width="5" stroke-linecap="round"/>'
};
for (const [name, body] of Object.entries(art)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="390" viewBox="0 0 360 260">${body}</svg>`;
  await writeFile(new URL(`food/${name}.png`, assets), new Resvg(svg).render().asPng());
}
const mascot = await readFile(new URL('fanfan.svg', assets), 'utf8');
const start = mascot.indexOf('<path d="M483 377');
const end = mascot.indexOf('<g transform="translate(410 96)');
if (start < 0 || end < start) throw new Error('Mascot source changed');
const simple = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="570" viewBox="190 135 420 400"><ellipse cx="406" cy="510" rx="180" ry="15" fill="#DAE2D0" opacity=".6"/>${mascot.slice(start, end)}</svg>`;
await writeFile(new URL('fanfan-simple.svg', assets), simple);
await writeFile(new URL('fanfan-simple.png', assets), new Resvg(simple).render().asPng());
console.log('Rendered 12 food category illustrations and simplified mascot.');

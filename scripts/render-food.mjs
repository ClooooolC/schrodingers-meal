import { Resvg } from '@resvg/resvg-js';
import { mkdir, writeFile } from 'node:fs/promises';
// Archive-only generator: these illustrations are not used as dish photos.
const assets = new URL('../output/legacy-food/', import.meta.url);
await mkdir(new URL('food/', assets), { recursive: true });

const ink = '#2A2520';
const shadow = '<ellipse cx="180" cy="218" rx="116" ry="15" fill="#1C1917" opacity=".08"/>';
const plate = shadow + `<ellipse cx="180" cy="154" rx="134" ry="74" fill="#FFFFFF" stroke="${ink}" stroke-width="2.6"/><ellipse cx="180" cy="152" rx="108" ry="54" fill="#F8F5EF" stroke="#E9E4DA" stroke-width="1.8"/>`;
const bowl = '<ellipse cx="180" cy="222" rx="88" ry="12" fill="#1C1917" opacity=".09"/>' +
  `<path d="M74 128h212c-10 72-42 93-106 93s-96-21-106-93" fill="#FFFFFF" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>` +
  `<path d="M90 168c24 12 156 12 180 0" stroke="#EA580C" stroke-width="3" opacity=".32" fill="none" stroke-linecap="round"/>` +
  `<ellipse cx="180" cy="128" rx="106" ry="41" fill="#FFFDF8" stroke="${ink}" stroke-width="2.8"/>`;
const warmBowl = '<ellipse cx="180" cy="222" rx="88" ry="12" fill="#1C1917" opacity=".09"/>' +
  `<path d="M76 128h208c-10 70-42 92-104 92s-94-22-104-92" fill="#2A2520" stroke="${ink}" stroke-width="2.8" stroke-linejoin="round"/>` +
  `<path d="M92 162c22 8 154 8 176 0" stroke="#F59E0B" stroke-width="2.5" opacity=".45" fill="none"/>` +
  `<ellipse cx="180" cy="128" rx="104" ry="40" fill="#FFFBF2" stroke="${ink}" stroke-width="2.8"/>`;

const broccoli = `<g fill="#22C55E" stroke="${ink}" stroke-width="2.2"><circle cx="116" cy="112" r="20"/><circle cx="137" cy="105" r="20"/><circle cx="127" cy="125" r="19"/></g><path d="m128 136 2 18" stroke="#16A34A" stroke-width="8" stroke-linecap="round"/>`;
const tomato = `<circle cx="242" cy="144" r="22" fill="#EF4444" stroke="${ink}" stroke-width="2.2"/><ellipse cx="235" cy="136" rx="6" ry="3.5" fill="#FCA5A5" transform="rotate(-25 235 136)"/><path d="m236 121 6 7 7-7m-7 7-9 2m9-2 9 3" stroke="#16A34A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const leaf = `<path d="M106 154c-36-46-2-72 20-45 21-35 56-10 36 18 28-8 44 20 14 37-30 16-46 15-70-10" fill="#4ADE80" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>`;
const meatChunks = Array.from({ length: 8 }, (_, i) => {
  const x = 112 + (i % 4) * 34;
  const y = 104 + Math.floor(i / 4) * 31;
  const fills = ['#C2410C', '#D97706', '#B45309', '#EA580C'];
  return `<rect x="${x}" y="${y}" width="33" height="25" rx="9" transform="rotate(${i % 2 ? -12 : 11} ${x + 16} ${y + 12})" fill="${fills[i % 4]}" stroke="${ink}" stroke-width="2"/>`;
}).join('');
const noodles = `<g fill="none" stroke="#F59E0B" stroke-width="7.5" stroke-linecap="round"><path d="M110 124c68-58 152 22 76 31-80 9-118-46-42-54 66-7 124 46 40 45-78-1-84-30-26-34 62-4 84 34 26 53"/><path d="M130 138c-1 28 88 37 114 3"/></g><g fill="none" stroke="#FDE68A" stroke-width="2.5" stroke-linecap="round" opacity=".8"><path d="M126 116c36-26 86 4 58 18"/><path d="M148 144c34 10 68 6 88-6"/></g>`;

const art = {
  rice: bowl +
    `<path d="M96 122c14-56 140-68 168 0" fill="#FFFFFF" stroke="#E7E2D8" stroke-width="2"/>` +
    broccoli +
    `<g transform="translate(26 2)">${meatChunks}</g>` +
    `<g fill="#FFFBEB"><circle cx="154" cy="112" r="2.2"/><circle cx="176" cy="108" r="2.2"/><circle cx="198" cy="116" r="2.2"/><circle cx="166" cy="132" r="2.2"/><circle cx="212" cy="128" r="2.2"/></g>` +
    `<path d="m148 96 18 8m42 30 16-7" stroke="#22C55E" stroke-width="4" stroke-linecap="round"/>`,

  noodles: warmBowl +
    `<ellipse cx="180" cy="128" rx="95" ry="33" fill="#FDE68A"/>` +
    noodles +
    `<rect x="104" y="80" width="32" height="44" rx="5" transform="rotate(-16 120 102)" fill="#1F2937" stroke="${ink}" stroke-width="2"/>` +
    `<ellipse cx="232" cy="108" rx="26" ry="20" fill="#FFFFFF" stroke="${ink}" stroke-width="2.2"/><ellipse cx="232" cy="108" rx="13" ry="11" fill="#F97316"/><circle cx="228" cy="104" r="3" fill="#FED7AA"/>` +
    `<path d="m168 96 14 7m-48 42 15 4m46 4 14-5" stroke="#16A34A" stroke-width="4.5" stroke-linecap="round"/>`,

  pastry: plate +
    [0, 1, 2, 3, 4].map(i => {
      const tx = 86 + (i % 3) * 66;
      const ty = 94 + Math.floor(i / 3) * 52;
      return `<g transform="translate(${tx} ${ty}) rotate(${i % 2 ? 10 : -8})"><path d="M0 28C-1-14 60-14 62 28c-14 18-48 18-62 0Z" fill="#FEF3C7" stroke="${ink}" stroke-width="2.3" stroke-linejoin="round"/><path d="M8 29c14 11 34 11 46 0" stroke="#D97706" stroke-width="4" stroke-linecap="round" opacity=".55"/><path d="m12 16 5 11m8-15 3 15m9-14-1 15m12-11-4 11" stroke="#D97706" stroke-width="1.8" stroke-linecap="round" opacity=".6"/></g>`;
    }).join(''),

  meat: plate +
    `<ellipse cx="180" cy="151" rx="98" ry="44" fill="#FED7AA" opacity=".65"/>` +
    `<g transform="translate(8 14)">${meatChunks}</g>` +
    `<path d="M126 116c12-14 34-10 42 4" stroke="#FFFBEB" stroke-width="3" stroke-linecap="round" opacity=".55" fill="none"/>` +
    `<path d="m124 114 14 14m86 12 20-14m-62 44 14-10" stroke="#22C55E" stroke-width="4.5" stroke-linecap="round"/>` +
    `<circle cx="242" cy="134" r="8" fill="#EF4444" stroke="${ink}" stroke-width="2"/>`,

  vegetable: plate +
    leaf +
    broccoli +
    tomato +
    `<g fill="#FEF9C3" stroke="${ink}" stroke-width="2.2"><rect x="166" y="110" width="34" height="30" rx="6" transform="rotate(-10 183 125)"/><rect x="172" y="148" width="34" height="30" rx="6" transform="rotate(9 189 163)"/></g>` +
    `<path d="M174 116h18M180 156h18" stroke="#F59E0B" stroke-width="3" stroke-linecap="round" opacity=".45"/>`,

  seafood: plate +
    `<path d="m94 148-26-34v68l26-29c60 62 146 31 172-3-34-43-118-60-172-2Z" fill="#94A3B8" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/>` +
    `<path d="M116 146c36 22 94 20 132 0" stroke="#E2E8F0" stroke-width="5" stroke-linecap="round" opacity=".7" fill="none"/>` +
    `<path d="m158 112 20-18 22 21m-30 61 20 19 18-20" fill="#64748B" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M220 122c-12 16-12 34 0 50" stroke="${ink}" stroke-width="2.4" fill="none"/><circle cx="242" cy="142" r="4.5" fill="${ink}"/>` +
    `<path d="m142 130-9 28m34-28-9 28m34-28-9 28" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity=".8"/>` +
    `<circle cx="264" cy="100" r="19" fill="#FACC15" stroke="${ink}" stroke-width="2.2"/><circle cx="264" cy="100" r="12" fill="#FEF08A"/>` +
    `<path d="m176 136 22 8m-6 12 18 4" stroke="#22C55E" stroke-width="3.5" stroke-linecap="round"/>`,

  soup: bowl +
    `<ellipse cx="180" cy="128" rx="96" ry="33" fill="#FDBA74"/>` +
    `<ellipse cx="180" cy="128" rx="82" ry="25" fill="#FED7AA" opacity=".65"/>` +
    `<g fill="#FFFFFF" stroke="${ink}" stroke-width="2"><rect x="122" y="110" width="28" height="19" rx="5"/><rect x="176" y="130" width="25" height="18" rx="5"/><rect x="212" y="110" width="24" height="18" rx="5"/></g>` +
    `<circle cx="158" cy="124" r="7" fill="#EF4444" stroke="${ink}" stroke-width="1.8"/>` +
    `<path d="m144 142 18-6m38-22 10-8m16 36 14-6" stroke="#16A34A" stroke-width="4.5" stroke-linecap="round"/>` +
    `<path d="M148 76c-8-12 8-18 0-30M182 72c-8-12 8-18 0-30M214 78c-8-12 8-18 0-30" stroke="#D6D3CD" stroke-width="3.5" stroke-linecap="round" fill="none"/>`,

  breakfast: plate +
    `<path d="m212 88 54 21-16 70-55-19Z" fill="#F59E0B" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="m217 100 37 15-12 48-35-12Z" fill="#FEF3C7"/>` +
    `<ellipse cx="142" cy="144" rx="62" ry="44" fill="#FFFFFF" stroke="${ink}" stroke-width="2.4"/>` +
    `<circle cx="148" cy="142" r="24" fill="#F97316" stroke="${ink}" stroke-width="2"/><ellipse cx="141" cy="134" rx="6" ry="3.5" fill="#FED7AA" transform="rotate(-28 141 134)"/>`,

  light: plate +
    leaf +
    `<g transform="translate(72 14)">${leaf}</g>` +
    tomato +
    `<path d="M142 176c-50-42 10-84 46-24l-13 31Z" fill="#BEF264" stroke="#16A34A" stroke-width="4.5" stroke-linejoin="round"/>` +
    `<ellipse cx="163" cy="158" rx="14" ry="16" fill="#92400E" stroke="${ink}" stroke-width="2"/><ellipse cx="159" cy="152" rx="3.5" ry="5" fill="#D97706" opacity=".6"/>`,

  world: plate +
    noodles +
    `<path d="M116 122c22-32 92-20 118 12-40 26-90 20-118-12Z" fill="#DC2626" stroke="${ink}" stroke-width="2.2" opacity=".92"/>` +
    `<g fill="#FEF3C7"><circle cx="150" cy="118" r="3"/><circle cx="182" cy="112" r="3"/><circle cx="198" cy="126" r="3"/><circle cx="166" cy="132" r="2.5"/></g>` +
    `<path d="M178 100c-18-24 12-26 15-9 15-13 31 8 4 15" fill="#22C55E" stroke="${ink}" stroke-width="2"/>`,

  snack: plate +
    `<path d="m96 152 62-64 68 70Z" fill="#FDE68A" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="m136 152 62-64 68 70Z" fill="#FEF3C7" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="m118 146 30-30" stroke="#22C55E" stroke-width="5.5" stroke-linecap="round"/>` +
    `<path d="m124 152 30-30" stroke="#EF4444" stroke-width="4.5" stroke-linecap="round"/>` +
    `<path d="m176 146 18-18" stroke="#F59E0B" stroke-width="5" stroke-linecap="round"/>` +
    `<g transform="translate(-14 22) scale(.82)">${tomato}</g>`,

  dessert: plate +
    `<path d="m108 122 84-44 60 52-72 52Z" fill="#FFFDF8" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="m108 122 72 36 72-28v42l-72 34-72-38Z" fill="#FDE68A" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="m108 140 72 35 72-29v12l-72 32-72-36Z" fill="#FB7185"/>` +
    `<path d="M182 81c15 0 21 13 14 27-5 9-10 13-14 13s-9-4-14-13c-7-14-1-27 14-27Z" fill="#EF4444" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<g fill="#FEF08A" opacity=".85"><circle cx="176" cy="96" r="1.4"/><circle cx="187" cy="98" r="1.4"/><circle cx="182" cy="108" r="1.4"/></g>` +
    `<path d="M172 84c4-6 8-6 10-1 2-5 6-5 10 1M182 82l1-8" stroke="#16A34A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
};

for (const [name, body] of Object.entries(art)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="390" viewBox="0 0 360 260">${body}</svg>`;
  await writeFile(new URL(`food/${name}.png`, assets), new Resvg(svg).render().asPng());
}
console.log('Rendered 12 legacy food category illustrations outside the mini-program package.');

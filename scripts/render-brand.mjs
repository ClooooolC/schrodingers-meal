import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const brandDir = new URL('../design/brand/', import.meta.url);
const assetsDir = new URL('../miniprogram/assets/', import.meta.url);
const source = fileURLToPath(new URL('avatar-source.png', brandDir));

export async function renderBrand() {
  await mkdir(assetsDir, { recursive: true });
  // Keep the chosen original outside the mini-program package. Export sizes only;
  // preserve the complete square composition, lettering and colours.
  const outputs = [
    { url: new URL('wechat-avatar.png', brandDir), width: 512, height: 512, png: true },
    { url: new URL('brand-icon.png', assetsDir), width: 128, height: 128, png: true },
    { url: new URL('fanfan.jpg', assetsDir), width: 640, height: 640 },
    { url: new URL('share-card.jpg', assetsDir), width: 500, height: 400 }
  ];
  for (const output of outputs) {
    const image = sharp(source).resize(output.width, output.height, {
      fit: 'contain', background: '#FAEEE5', kernel: 'lanczos3'
    });
    if (output.png) image.png({ palette: true, colours: 256, compressionLevel: 9 });
    else image.jpeg({ quality: 86, mozjpeg: true });
    await image.toFile(fileURLToPath(output.url));
    console.log(`Brand: ${output.url.pathname.split('/').pop()} ${output.width}x${output.height}, ${(await stat(output.url)).size} bytes`);
  }
}

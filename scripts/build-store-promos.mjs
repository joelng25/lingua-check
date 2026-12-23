import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const sharp = require(process.env.SHARP_MODULE || 'sharp');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'store-assets');
await mkdir(join(out, 'source'), { recursive: true });
const iconBytes = await readFile(join(root, 'src/icons/icon128.png'));
await writeFile(join(out, 'icon-128.png'), iconBytes);
const icon = 'data:image/png;base64,' + iconBytes.toString('base64');
for (const [width, height] of [[440, 280], [1400, 560]]) {
  const small = width === 440;
  const content = small
    ? `<image x="28" y="26" width="68" height="68" href="${icon}"/><rect x="319" y="35" width="91" height="32" rx="16" fill="#38d3ad1f" stroke="#55dab95f"/><text x="364" y="56" text-anchor="middle" fill="#80e3c9" font-size="13" font-weight="700">LOCAL</text><text x="30" y="151" fill="#fff" font-size="36" font-weight="700">LinguaCheck</text><text x="32" y="191" fill="#c0d2ed" font-size="19">Ortografía local</text><path d="M33 214h63" stroke="#50d9b8" stroke-width="3"/><text x="32" y="249" fill="#a9c5e1" font-size="16">CA · ES · EN-US</text>`
    : `<image x="84" y="66" width="100" height="100" href="${icon}"/><text x="86" y="282" fill="#fff" font-size="80" font-weight="700">LinguaCheck</text><text x="90" y="345" fill="#c5d8ef" font-size="31">Ortografía local</text><text x="92" y="416" fill="#8fe5ce" font-size="25">CA · ES · EN-US</text><g transform="translate(930,167)"><rect width="360" height="228" rx="23" fill="#f7fbff"/><text x="34" y="56" fill="#6c7f95" font-size="15">DICCIONARIOS INCLUIDOS</text><text x="34" y="116" fill="#28415d" font-size="30">eror</text><path d="M35 126h59" stroke="#e46c72" stroke-width="3"/><path d="M141 107h52m-13-13 13 13-13 13" fill="none" stroke="#8296ac" stroke-width="3"/><text x="222" y="116" fill="#17826e" font-size="30">error</text><path d="M37 181h130m24 0h130" stroke="#dfebf5" stroke-width="13" stroke-linecap="round"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="#143e79"/><stop offset="1" stop-color="#122b48"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#b)"/><circle cx="${width * .84}" cy="${height * .1}" r="${height * 1.05}" fill="#51d2af" opacity=".04"/><g font-family="Arial,sans-serif">${content}</g></svg>`;
  const name = `promo-${width}x${height}`;
  await writeFile(join(out, 'source', name + '.svg'), svg);
  await sharp(Buffer.from(svg)).removeAlpha().png().toFile(join(out, name + '.png'));
}
console.log('Promotional images: 440x280 and 1400x560, RGB PNG');

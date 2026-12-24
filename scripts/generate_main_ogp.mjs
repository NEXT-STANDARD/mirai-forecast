// トップと予想チャレンジの共有画像、アプリのアイコンを作り直す。
//   node scripts/generate_main_ogp.mjs
//
// 元の絵は scripts/ogp/*.svg。実行する環境に Dela Gothic One が無くても同じ画像になるよう、
// 文字は輪郭の図形にしてある（文言を変えるときは SVG ごと作り直す）。
import sharp from 'sharp';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const targets = [
  ['main.svg', 'ogp-main.png', 1200, 630],
  ['challenge-2027.svg', 'ogp-challenge-2027.png', 1200, 630],
  ['app-icon.svg', 'apple-touch-icon.png', 180, 180],
  ['app-icon.svg', 'pwa-192.png', 192, 192],
  ['app-icon.svg', 'pwa-512.png', 512, 512],
];

for (const [source, output, width, height] of targets) {
  await sharp(path.join(ROOT, 'scripts/ogp', source), { density: 300 })
    .resize(width, height)
    .png({ palette: true })
    .toFile(path.join(ROOT, 'public', output));
  console.log(`✅ public/${output}`);
}

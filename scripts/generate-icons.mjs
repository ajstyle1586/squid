import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, 'public', 'red-light-logo.png');
const OUT_DIR = path.join(ROOT, 'public', 'icons');
const ASSETS_DIR = path.join(ROOT, 'assets');

if (!fs.existsSync(SOURCE)) {
  console.error(`Source logo not found at: ${SOURCE}`);
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

const BG = { r: 0, g: 0, b: 0, alpha: 1 };

async function renderStandardIcon(size, outPath, scale = 1.0) {
  const innerSize = Math.round(size * scale);
  const logoBuffer = await sharp(SOURCE)
    .resize(innerSize, innerSize, { fit: 'contain', background: BG })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: BG,
    },
  })
    .composite([{ input: logoBuffer, gravity: 'center' }])
    .flatten({ background: '#000000' })
    .png()
    .toFile(outPath);

  console.log(`Generated ${path.relative(ROOT, outPath)} (${size}x${size})`);
}

async function run() {
  // Standard PWA icons ("any")
  await renderStandardIcon(192, path.join(OUT_DIR, 'icon-192.png'), 1.0);
  await renderStandardIcon(512, path.join(OUT_DIR, 'icon-512.png'), 1.0);

  // Maskable adaptive icons (~80% safe-zone scale centered on #000000)
  await renderStandardIcon(192, path.join(OUT_DIR, 'icon-maskable-192.png'), 0.8);
  await renderStandardIcon(512, path.join(OUT_DIR, 'icon-maskable-512.png'), 0.8);

  // iOS Apple Touch Icon (opaque #000000 background)
  await renderStandardIcon(180, path.join(OUT_DIR, 'apple-touch-icon-180.png'), 0.92);

  // Favicons
  await renderStandardIcon(32, path.join(OUT_DIR, 'favicon-32.png'), 1.0);
  await renderStandardIcon(16, path.join(OUT_DIR, 'favicon-16.png'), 1.0);

  // Master 1024x1024 APK / Capacitor icon
  await renderStandardIcon(1024, path.join(ASSETS_DIR, 'icon.png'), 0.94);

  console.log('All RED LIGHT: NIGHT RUN icons generated successfully.');
}

run().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});

/* PulseHR — face model downloader.
 * Ensures the face-api weight files required for facial login exist in
 * public/models/. Copies them from the installed npm package when possible,
 * otherwise downloads from the vladmandic/face-api GitHub repo.
 *
 * Usage:  npm run models:download
 */
import { copyFileSync, existsSync, mkdirSync, writeFile } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DEST = join(ROOT, 'public', 'models');

const REQUIRED = [
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model.bin',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.bin',
];

const PKG_MODEL_DIR = join(dirname(require.resolve('@vladmandic/face-api/package.json')), 'model');
const GITHUB_RAW = 'https://raw.githubusercontent.com/vladmandic/face-api/master/model/';

mkdirSync(DEST, { recursive: true });

for (const file of REQUIRED) {
  const dest = join(DEST, file);
  if (existsSync(dest)) {
    console.log(`OK  ${file} (already present)`);
    continue;
  }

  const packaged = join(PKG_MODEL_DIR, file);
  if (existsSync(packaged)) {
    copyFileSync(packaged, dest);
    console.log(`OK  ${file} (copied from @vladmandic/face-api package)`);
    continue;
  }

  console.log(`..  downloading ${file}…`);
  const res = await fetch(GITHUB_RAW + file);
  if (!res.ok) {
    throw new Error(`Failed to download ${file}: HTTP ${res.status}`);
  }
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
  console.log(`OK  ${file} (downloaded from GitHub)`);
}

console.log('All facial login models are present in public/models/.');

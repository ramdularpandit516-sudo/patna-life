// Bundles the game (Three.js + real OSM data) into a single game.js for static hosting.
import { build } from 'esbuild';
import { statSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outfile = path.join(root, 'game.js');
const t0 = Date.now();
await build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: false,
  legalComments: 'none',
  outfile,
  logLevel: 'warning',
});
const kb = (statSync(outfile).size / 1024).toFixed(0);
console.log(`built game.js (${kb} KB) in ${Date.now() - t0} ms`);

// Optional: keep a copy for the portable server folder.
if (process.argv.includes('--dist')) {
  const dist = path.join(root, 'dist');
  mkdirSync(dist, { recursive: true });
  for (const f of ['index.html', 'styles.css', 'game.js']) copyFileSync(path.join(root, f), path.join(dist, f));
  for (const f of ['patna-life-cinematic.mp4', 'patna-life-poster.jpg']) {
    if (existsSync(path.join(root, 'media', f))) { mkdirSync(path.join(dist, 'media'), { recursive: true }); copyFileSync(path.join(root, 'media', f), path.join(dist, 'media', f)); }
  }
  console.log('copied static site to dist/');
}

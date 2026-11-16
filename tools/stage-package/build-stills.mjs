// Render the fallback stills (point cloud only, and point cloud + overlay everywhere) from the
// package's own renderer at fixed sizes, so the fallback matches the live stage exactly.
// Usage: node build-stills.mjs <package-dir> <served-manifest-url> [overlayId]
// Seam stages get base + overlay; other stages get one image per offered color mode
// (base = true color, classified, intensity), with linework in its default state.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { stripWebpMetadata } from './webp-strip.mjs';

const [dir, manifestUrl, overlayId] = process.argv.slice(2);
const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const seam = (pkg.controls ?? { seam: true }).seam;
const modes = seam ? [] : (pkg.controls.colorModes.length ? pkg.controls.colorModes : ['rgb']);
const KEY = { rgb: 'base', class: 'classified', intensity: 'intensity' };
const sizes = [
  { aspect: '16:10', width: 1600, height: 1000 },
  { aspect: '4:3', width: 1200, height: 900 },
];
const page = await launch({ userDataDir: path.join(os.tmpdir(), 'stage-package-cdp-profile'), port: 9334 });
await page.viewport(1280, 900);
const q = new URLSearchParams({ bare: '1', budget: 'full', pkg: manifestUrl, ...(overlayId ? { overlay: overlayId } : {}) });
await page.goto(`http://localhost:5173/tools/stage-package/stage-review.html?${q}`);
await page.waitFor(`window.__stage.stats.some((s) => s.phase === 'loaded')`);
const stills = [];
for (const s of sizes) {
  const shots = await page.eval(`(() => {
    const r = window.__stage.renderer;
    r.resize(${s.width}, ${s.height}, 1);
    if (${seam}) {
      r.setReveal(0); const base = r.snapshot('image/webp', 0.85);
      r.setReveal(1); const overlay = r.snapshot('image/webp', 0.85);
      return { base, overlay };
    }
    const out = {};
    for (const [mode, key] of ${JSON.stringify(modes.map((m) => [m, KEY[m]]))}) {
      r.setColorMode(mode); out[key] = r.snapshot('image/webp', 0.85);
    }
    r.setColorMode('rgb');
    return out;
  })()`);
  const tag = s.aspect.replace(':', 'x');
  const keys = seam ? ['base', 'overlay'] : modes.map((m) => KEY[m]);
  const entry = { aspect: s.aspect, width: s.width, height: s.height };
  for (const k of keys) entry[k] = `still-${tag}-${k}.webp`;
  for (const k of keys) fs.writeFileSync(path.join(dir, entry[k]), stripWebpMetadata(Buffer.from(shots[k].split(',')[1], 'base64')));
  stills.push(entry);
  console.log(entry);
}
await page.close();
fs.mkdirSync(`${dir}.build`, { recursive: true });
fs.writeFileSync(path.join(`${dir}.build`, 'stills.json'), JSON.stringify(stills, null, 2));

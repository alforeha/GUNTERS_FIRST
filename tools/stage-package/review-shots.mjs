// Capture review screenshots of overlay/color/class combinations. Usage: node review-shots.mjs <out-dir>
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';

const outDir = process.argv[2];
const combos = [
  { overlay: 'pdf-ortho', color: 'rgb', classes: [1, 2] },
  { overlay: 'pdf-ortho', color: 'rgb', classes: [2] },
  { overlay: 'pdf-ortho', color: 'class', classes: [1, 2] },
  { overlay: 'pdf-linework', color: 'rgb', classes: [1, 2] },
  { overlay: 'pdf-linework', color: 'rgb', classes: [2] },
  { overlay: 'pdf-linework', color: 'class', classes: [2] },
];
const page = await launch({ userDataDir: path.join(os.tmpdir(), 'stage-package-cdp-profile'), port: 9334 });
await page.viewport(1100, 760);
for (const c of combos) {
  await page.goto(`http://localhost:5173/tools/stage-package/stage-review.html?bare=1&overlay=${c.overlay}&color=${c.color}`);
  await page.waitFor(`window.__stage.stats.some((s) => s.phase === 'loaded')`);
  await page.eval(`(async () => { const r = window.__stage.renderer; r.setVisibleClasses(${JSON.stringify(c.classes)}); r.setReveal(0.5); await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))); })()`);
  const rect = await page.eval(`(() => { const b = document.querySelector('figure > div').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; })()`);
  console.log(await page.screenshot(path.join(outDir, `${c.overlay}-${c.color}-${c.classes.join('')}.png`), rect));
}
await page.close();

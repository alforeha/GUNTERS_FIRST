// Private QA run for a stage package in headless Edge: load timing, frame timing during a seam
// sweep and a class toggle, and screenshots at desktop and phone sizes.
// Usage: node stage-qa.mjs <out-dir> [overlay ...]   (needs the Vite dev server)
// Phone runs emulate viewport, DPR and CPU throttling only — the GPU is still this machine's.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';

const [outDir, ...overlayArgs] = process.argv.slice(2);
const overlays = overlayArgs.length ? overlayArgs : ['pdf-ortho', 'pdf-linework', 'image-geotiff'];
const ORIGIN = process.env.STAGE_ORIGIN ?? 'http://localhost:5173';
const profiles = [
  { name: 'desktop', width: 1280, height: 900, dpr: 1, mobile: false, cpu: 1 },
  { name: 'phone', width: 390, height: 844, dpr: 3, mobile: true, cpu: 4 },
];
fs.mkdirSync(outDir, { recursive: true });
const page = await launch({ userDataDir: path.join(os.tmpdir(), 'stage-package-cdp-profile'), port: 9334 });
await page.send('Network.enable');
await page.send('Network.setCacheDisabled', { cacheDisabled: true });
const report = [];

const sweep = `(async () => {
  const r = window.__stage.renderer;
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  const px = new Uint8Array(4);
  const timed = (fn) => { const t = performance.now(); fn(); r.renderNow(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const frames = [];
  for (let i = 0; i <= 60; i++) frames.push(timed(() => r.setReveal(i / 60)));
  const toggles = [];
  for (let i = 0; i < 10; i++) toggles.push(timed(() => r.setVisibleClasses(i % 2 ? [1, 2] : [2])));
  r.setVisibleClasses([1, 2]);
  r.setReveal(0.5);
  // Real rAF cadence while the seam moves (what a drag feels like).
  const stamps = [];
  await new Promise((done) => { let i = 0; const step = (t) => { stamps.push(t); r.setReveal((i % 60) / 60); if (++i < 90) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
  const gaps = stamps.slice(1).map((t, i) => t - stamps[i]).sort((a, b) => a - b);
  const q = (a, p) => +a[Math.floor(a.length * p)].toFixed(2);
  frames.sort((a, b) => a - b); toggles.sort((a, b) => a - b);
  r.setReveal(0.5);
  return { gpuFrameMs: { median: q(frames, 0.5), p95: q(frames, 0.95) }, classToggleMs: { median: q(toggles, 0.5), max: q(toggles, 0.99) },
    rafGapMs: { median: q(gaps, 0.5), p95: q(gaps, 0.95) }, jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null };
})()`;

for (const prof of profiles) {
  await page.viewport(prof.width, prof.height, { mobile: prof.mobile, dpr: prof.dpr });
  await page.send('Emulation.setCPUThrottlingRate', { rate: prof.cpu });
  for (const overlay of overlays) {
    const t0 = Date.now();
    await page.goto(`${ORIGIN}/tools/stage-package/stage-review.html?bare=1&overlay=${overlay}${process.env.STAGE_COLOR ? `&color=${process.env.STAGE_COLOR}` : ''}`);
    await page.waitFor(`window.__stage.stats.some((s) => s.phase === 'loaded')`, 180_000);
    const wall = Date.now() - t0;
    const stats = await page.eval(`window.__stage.stats.at(-1)`);
    const first = await page.eval(`window.__stage.stats.find((s) => s.phase === 'first-chunk')`);
    await new Promise((r) => setTimeout(r, 300));
    const timing = await page.eval(sweep);
    const rect = await page.eval(`(() => { const b = document.querySelector('figure').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; })()`);
    const shot = await page.screenshot(path.join(outDir, `${prof.name}-${overlay}${process.env.STAGE_COLOR ? '-' + process.env.STAGE_COLOR : ''}.png`), rect);
    const row = { profile: prof.name, overlay, wallMsToLoaded: wall, firstChunkMs: first?.firstChunkMs, allChunksMs: stats.allChunksMs, overlayMs: stats.overlayMs,
      points: stats.pointsLoaded, mbLoaded: +(stats.bytesLoaded / 1048576).toFixed(1), renderer: stats.renderer, ...timing, shot };
    report.push(row);
    console.log(JSON.stringify(row));
  }
}
await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
await page.close();
fs.writeFileSync(path.join(outDir, 'qa-report.json'), JSON.stringify(report, null, 2));

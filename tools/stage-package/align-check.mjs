// Measure the offset between two overlay rasters in the same stage frame where both have
// coverage (brute-force gray SAD search). Usage: node align-check.mjs <served-a> <served-b> <ftPerPx>
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';

const [a, b, res] = process.argv.slice(2);
const page = await launch({ userDataDir: path.join(os.tmpdir(), 'stage-package-cdp-profile'), port: 9334 });
await page.goto('http://localhost:5173/tools/stage-package/browser-tools.html', { waitFor: 'window.toolsReady' });
const out = await page.eval(`(async () => {
  const load = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas');
    c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  const A = await load(${JSON.stringify(a)}), B = await load(${JSON.stringify(b)});
  const W = A.width, H = A.height, R = 12, step = 3;
  const g = (d, i) => d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11;
  let best = null;
  const scores = {};
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    let s = 0, n = 0, ma = 0, mb = 0;
    for (let y = R; y < H - R; y += step) for (let x = R; x < W - R; x += step) {
      const ia = (y * W + x) * 4, ib = ((y + dy) * W + x + dx) * 4;
      if (A.data[ia + 3] < 250 || B.data[ib + 3] < 250) continue;
      s += Math.abs(g(A, ia) - g(B, ib)); n++;
    }
    const v = s / n; scores[dx + ',' + dy] = v;
    if (!best || v < best.v) best = { dx, dy, v, n };
  }
  return { best, zero: scores['0,0'] };
})()`);
await page.close();
console.log({ ...out, offsetFt: { dx: out.best.dx * Number(res), dy: -out.best.dy * Number(res) } });

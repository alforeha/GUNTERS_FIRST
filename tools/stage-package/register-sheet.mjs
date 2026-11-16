// Register a plotted PDF sheet to CAD coordinates by fitting a 2D similarity transform between
// the sheet's rendered ink on one layer and the same layer's DXF geometry (ICP refinement).
// Usage: node register-sheet.mjs --pdf /served/path.pdf --layer NAME --dxf-points pts.json --dpi 150 --out reg.json
// Needs the Vite dev server running (serves tools/stage-package/browser-tools.html).
// Output is PRIVATE: it maps sheet pixels to source coordinates.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';

function args() {
  const o = { dpi: 150, origin: 'http://localhost:5173' };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '').replace(/-(\w)/g, (_, c) => c.toUpperCase())] = a[i + 1];
  o.dpi = Number(o.dpi);
  return o;
}

/** Least-squares similarity q ≈ A·p + t (A = scale·rotation), using complex arithmetic. */
function fitSimilarity(P, Q) {
  const n = P.length;
  let px = 0, py = 0, qx = 0, qy = 0;
  for (let i = 0; i < n; i++) { px += P[i][0]; py += P[i][1]; qx += Q[i][0]; qy += Q[i][1]; }
  px /= n; py /= n; qx /= n; qy /= n;
  let re = 0, im = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const ax = P[i][0] - px, ay = P[i][1] - py, bx = Q[i][0] - qx, by = Q[i][1] - qy;
    re += bx * ax + by * ay;
    im += by * ax - bx * ay;
    den += ax * ax + ay * ay;
  }
  const a = re / den, b = im / den;
  return { a, b, tx: qx - (a * px - b * py), ty: qy - (b * px + a * py) };
}

const apply = (T, p) => [T.a * p[0] - T.b * p[1] + T.tx, T.b * p[0] + T.a * p[1] + T.ty];

function grid(points, cell) {
  const m = new Map();
  for (const p of points) {
    const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
    (m.get(k) ?? m.set(k, []).get(k)).push(p);
  }
  return {
    nearest(q, maxD) {
      const cx = Math.floor(q[0] / cell), cy = Math.floor(q[1] / cell);
      const r = Math.ceil(maxD / cell);
      let best = null, bd = maxD * maxD;
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        for (const p of m.get(`${cx + dx},${cy + dy}`) ?? []) {
          const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
          if (d < bd) { bd = d; best = p; }
        }
      }
      return best ? { p: best, d: Math.sqrt(bd) } : null;
    },
  };
}

const opt = args();
const cad = JSON.parse(fs.readFileSync(opt.dxfPoints, 'utf8')).points;
const page = await launch({ userDataDir: path.join(os.tmpdir(), 'stage-package-cdp-profile'), port: 9334 });
await page.goto(`${opt.origin}/tools/stage-package/browser-tools.html`, { waitFor: 'window.toolsReady' });
const ink = await page.eval(`inkPixels(${JSON.stringify(opt.pdf)}, 1, { dpi: ${opt.dpi}, onlyLayers: [${JSON.stringify(opt.layer)}] })`);
await page.close();

// Sheet pixel (u, v) -> math frame (u, -v) so a north-up plot needs no reflection.
let sheet = [];
for (let i = 0; i < ink.points.length; i += 2) sheet.push([ink.points[i], -ink.points[i + 1]]);
if (sheet.length > 40000) sheet = sheet.filter((_, i) => i % Math.ceil(sheet.length / 40000) === 0);
const bb = (pts) => pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
const G = grid(cad, 2);
// Coarse initialisation: match centroids and RMS radius, then search rotation (sheets may be
// plotted in a rotated viewport) and keep the angle with the most close matches.
const centroid = (pts) => pts.reduce((c, p) => [c[0] + p[0] / pts.length, c[1] + p[1] / pts.length], [0, 0]);
const radius = (pts, c) => Math.sqrt(pts.reduce((s, p) => s + (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2, 0) / pts.length);
const sc = centroid(sheet), cc = centroid(cad);
const s0 = radius(cad, cc) / radius(sheet, sc);
const probe = sheet.filter((_, i) => i % Math.ceil(sheet.length / 3000) === 0);
let T = null;
let bestScore = -1;
for (let deg = -180; deg < 180; deg += 1) {
  const r = (deg * Math.PI) / 180;
  const a = s0 * Math.cos(r), b = s0 * Math.sin(r);
  const cand = { a, b, tx: cc[0] - (a * sc[0] - b * sc[1]), ty: cc[1] - (b * sc[0] + a * sc[1]) };
  let score = 0;
  for (const p of probe) if (G.nearest(apply(cand, p), 6)) score++;
  if (score > bestScore) { bestScore = score; T = cand; }
}
console.log(`ink px ${sheet.length}; initial scale ${s0.toFixed(4)} ft/px; best coarse angle ${((Math.atan2(T.b, T.a) * 180) / Math.PI).toFixed(0)}° (${bestScore}/${probe.length})`);

let maxD = 20;
let stats = null;
for (let it = 0; it < 40; it++) {
  const P = [], Q = [], D = [];
  for (const p of sheet) {
    const hit = G.nearest(apply(T, p), maxD);
    if (hit) { P.push(p); Q.push(hit.p); D.push(hit.d); }
  }
  T = fitSimilarity(P, Q);
  D.sort((x, y) => x - y);
  stats = { pairs: P.length, of: sheet.length, median: D[D.length >> 1], p90: D[Math.floor(D.length * 0.9)], rms: Math.sqrt(D.reduce((s, d) => s + d * d, 0) / D.length) };
  maxD = Math.max(1.5, Math.min(maxD, stats.p90 * 3));
}
const scale = Math.hypot(T.a, T.b);
const rotDeg = (Math.atan2(T.b, T.a) * 180) / Math.PI;
console.log({ ftPerPx: scale, ftPerInch: scale * opt.dpi, rotDeg, ...stats });
fs.writeFileSync(opt.out, JSON.stringify({
  note: 'PRIVATE. Maps sheet render pixels (u, v) at dpi to source coordinates: x = a*u + b*v + tx, y = b*u - a*v + ty.',
  dpi: opt.dpi, width: ink.width, height: ink.height, layer: opt.layer,
  transform: T, ftPerPx: scale, rotDeg, residualFt: stats,
}, null, 2));

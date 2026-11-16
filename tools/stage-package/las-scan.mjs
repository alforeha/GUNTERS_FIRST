// Stream a LAS file once; report approximate class counts and write top-down overview rasters.
// Usage: node las-scan.mjs <las> <private-out-dir> [ftPerPixel=2] [stride=7]
// Output is PRIVATE QA material: overview.json holds source coordinates.
import fs from 'node:fs';
import path from 'node:path';
import { encodePng } from './png.mjs';
import { readLasHeader, forEachPoint } from './las-read.mjs';

const [file, outDir, ftArg, strideArg] = process.argv.slice(2);
const ftPerPx = Number(ftArg ?? 2);
const stride = Number(strideArg ?? 7);
const h = readLasHeader(file);
const W = Math.ceil((h.maxX - h.minX) / ftPerPx) + 1;
const H = Math.ceil((h.maxY - h.minY) / ftPerPx) + 1;
const rgb = new Uint8Array(W * H * 4);
const topZ = new Float32Array(W * H).fill(-Infinity);
const clsTop = new Uint8Array(W * H);
const classCounts = new Float64Array(256);
const t0 = Date.now();
await forEachPoint(
  file,
  h,
  (x, y, z, cls, r, g, b) => {
    classCounts[cls]++;
    const px = ((x - h.minX) / ftPerPx) | 0;
    const py = ((h.maxY - y) / ftPerPx) | 0;
    const i = py * W + px;
    if (z > topZ[i]) {
      topZ[i] = z;
      rgb[i * 4] = r;
      rgb[i * 4 + 1] = g;
      rgb[i * 4 + 2] = b;
      rgb[i * 4 + 3] = 255;
      clsTop[i] = cls;
    }
  },
  { stride, onProgress: (pct) => process.stdout.write(`\r${pct.toFixed(0)}%   `) },
);
console.log(`\nscan ${((Date.now() - t0) / 1000).toFixed(1)}s`);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'overview-rgb.png'), encodePng(W, H, rgb));
const PALETTE = {
  1: [200, 200, 200], 2: [170, 120, 60], 3: [120, 200, 90], 4: [60, 160, 60], 5: [20, 110, 30],
  6: [220, 60, 60], 7: [255, 0, 255], 9: [60, 120, 240], 11: [80, 80, 80], 17: [240, 200, 0], 18: [255, 0, 255],
};
const cimg = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) {
  if (topZ[i] === -Infinity) continue;
  cimg.set([...(PALETTE[clsTop[i]] ?? [0, 0, 0]), 255], i * 4);
}
fs.writeFileSync(path.join(outDir, 'overview-class.png'), encodePng(W, H, cimg));
const counts = {};
classCounts.forEach((n, c) => {
  if (n) counts[c] = n * stride;
});
fs.writeFileSync(path.join(outDir, 'overview.json'), JSON.stringify({ header: h, ftPerPx, width: W, height: H, approxClassCounts: counts }, null, 2));
console.log(counts);

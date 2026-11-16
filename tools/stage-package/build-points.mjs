// Crop a LAS file to a box, thin it with a 3D voxel grid, shift it to a local origin/datum and
// write a compact web point buffer (quantized, struct-of-arrays) for GuidedModelStage.
//
// Usage: node build-points.mjs --las in.las --bbox minX,minY,maxX,maxY --origin x,y --datum z|auto
//                              --voxel ft --out points.bin [--stats stats.json]
//
// View mode (a pinned perspective camera from a viewer presentation-view file):
//        node build-points.mjs --las in.las --view saved.gunters-view.json --origin x,y|auto
//                              --datum auto --voxel <near ft> --per-ft <spacing ft per ft of range>
//                              [--max-dist ft] [--design-aspect 1.6] [--min-aspect 1.3333]
//                              --out points.bin --stats stats.json
//   Keeps only points inside the camera frustum (widest stage aspect, small margin) and thins
//   them with a voxel size that grows with range, max(voxel, range * per-ft), so on-screen
//   spacing stays roughly even. The local camera goes to the PRIVATE stats for the manifest.
//
// Writes <out-stem>-0.bin, -1.bin, … of up to 262,144 points each. Chunk layout (little endian,
// no header; described by the manifest), N = points in that chunk:
//   positions  Uint16 × 3 × N   quantized over the manifest's local bounds
//   colors     Uint8  × 3 × N   RGB
//   classes    Uint8  × N       ASPRS class code
//   intensity  Uint8  × N       LAS intensity stretched over its 1st-99th percentile
//                               (only with --intensity 1; the manifest says points.intensity)
// Points are shuffled before chunking, so the first k chunks are a uniform subsample
// (a phone can load fewer chunks than a desktop).
import fs from 'node:fs';
import path from 'node:path';
import { readLasHeader, forEachPoint } from './las-read.mjs';

const CHUNK = 262_144;

function args() {
  const o = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
  const nums = (s) => s.split(',').map(Number);
  return {
    las: o.las, bbox: o.bbox ? nums(o.bbox) : null, origin: o.origin === 'auto' ? 'auto' : nums(o.origin),
    datum: o.datum === 'auto' ? 'auto' : Number(o.datum), voxel: Number(o.voxel), out: o.out, stats: o.stats,
    view: o.view ?? null, perFt: Number(o['per-ft'] ?? 0.0018), maxDist: Number(o['max-dist'] ?? 2500),
    designAspect: Number(o['design-aspect'] ?? 1.6), minAspect: Number(o['min-aspect'] ?? 4 / 3),
    intensity: o.intensity === '1',
  };
}

const opt = args();
const h = readLasHeader(opt.las);
const v = opt.voxel;

// Pinned perspective camera (survey coordinates; private input).
let cam = null;
if (opt.view) {
  const saved = JSON.parse(fs.readFileSync(opt.view, 'utf8'));
  if (saved.format !== 'gunters-presentation-view' || saved.camera?.mode !== 'orbit') throw new Error('view must be a saved 3D (orbit) presentation view');
  const [ex, ey, ez] = saved.camera.positionWorld;
  const [tx, ty, tz] = saved.camera.targetWorld;
  const len = Math.hypot(tx - ex, ty - ey, tz - ez);
  const fwd = [(tx - ex) / len, (ty - ey) / len, (tz - ez) / len];
  const rl = Math.hypot(fwd[0], fwd[1]);
  const right = [fwd[1] / rl, -fwd[0] / rl, 0]; // fwd x z-up, normalized
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  const tanV = Math.tan((saved.camera.framing * Math.PI) / 360);
  const tanH = tanV * opt.designAspect;
  const margin = 1.06;
  cam = {
    eye: [ex, ey, ez], target: [tx, ty, tz], fwd, right, up, fovDeg: saved.camera.framing,
    tanH: tanH * margin, tanV: Math.max(tanV, tanH / opt.minAspect) * margin,
  };
  const d = opt.maxDist;
  opt.bbox = opt.bbox ?? [Math.max(h.minX, ex - d), Math.max(h.minY, ey - d), Math.min(h.maxX, ex + d), Math.min(h.maxY, ey + d)];
  if (opt.origin === 'auto') opt.origin = [Math.round(tx / 10) * 10, Math.round(ty / 10) * 10];
}
const [minX, minY, maxX, maxY] = opt.bbox;
const NX = Math.ceil((maxX - minX) / v) + 1;
const NY = Math.ceil((maxY - minY) / v) + 1;
const NZ = Math.ceil((h.maxZ - h.minZ) / v) + 1;
if (NX * NY * NZ > 2 ** 47) throw new Error('voxel grid too fine for the key space');
const seen = new Set();
const levels = {};
const xs = [], ys = [], zs = [], rgb = [], cls = [], lvl = [], inten = [];
const classCounts = {};
const t0 = Date.now();
await forEachPoint(
  opt.las,
  h,
  (x, y, z, c, r, g, b, intensity) => {
    let key;
    if (cam) {
      const dx = x - cam.eye[0], dy = y - cam.eye[1], dz = z - cam.eye[2];
      const depth = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
      if (depth < 1) return;
      if (Math.abs(dx * cam.right[0] + dy * cam.right[1]) > depth * cam.tanH) return;
      if (Math.abs(dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2]) > depth * cam.tanV) return;
      const range = Math.hypot(dx, dy, dz);
      if (range > opt.maxDist) return;
      // Level L uses voxels of v * 2^L (nested grids); the level is part of the key.
      const level = Math.max(0, Math.ceil(Math.log2((range * opt.perFt) / v)));
      const s = v * 2 ** level;
      key = level * 2 ** 47 + Math.floor((x - minX) / s) + NX * (Math.floor((y - minY) / s) + NY * Math.floor((z - h.minZ) / s));
      if (seen.has(key)) return;
      levels[level] = (levels[level] ?? 0) + 1;
      lvl.push(level);
    } else {
      lvl.push(0);
      key = Math.floor((x - minX) / v) + NX * (Math.floor((y - minY) / v) + NY * Math.floor((z - h.minZ) / v));
      if (seen.has(key)) return;
    }
    seen.add(key);
    xs.push(x - opt.origin[0]);
    ys.push(y - opt.origin[1]);
    zs.push(z);
    rgb.push(r, g, b);
    cls.push(c);
    inten.push(intensity);
    classCounts[c] = (classCounts[c] ?? 0) + 1;
  },
  { bbox: opt.bbox, onProgress: (p) => process.stdout.write(`\r${p.toFixed(0)}%  kept ${xs.length}   `) },
);
const N = xs.length;
console.log(`\nkept ${N} points in ${((Date.now() - t0) / 1000).toFixed(1)}s`, classCounts, cam ? { levels } : '');

// Datum: a plain local reference so published elevations are relative, not source values.
const datum = opt.datum === 'auto' ? Math.floor(zs.reduce((m, z) => Math.min(m, z), Infinity) / 10) * 10 : opt.datum;
for (let i = 0; i < N; i++) zs[i] -= datum;

// Intensity stretch (percentiles of the kept points; the range stays in the private stats).
let intensityRange = null;
if (opt.intensity) {
  const sorted = Uint16Array.from(inten).sort();
  intensityRange = [sorted[Math.floor(N * 0.01)], sorted[Math.floor(N * 0.99)]];
}

// Deterministic shuffle (xorshift), then put one point per voxel of twice the size first: a
// prefix of the chunks is an even, coarser cloud (no random holes), the rest refines it.
const shuffled = new Uint32Array(N).map((_, i) => i);
let seed = 0x9e3779b9;
for (let i = N - 1; i > 0; i--) {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  const j = (seed >>> 0) % (i + 1);
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}
const coarseSeen = new Set();
const coarse = [], fine = [];
for (const i of shuffled) {
  const cs = v * 2 ** (lvl[i] + 1);
  const key = lvl[i] * 2 ** 47 + Math.floor((xs[i] + opt.origin[0] - minX) / cs) + NX * (Math.floor((ys[i] + opt.origin[1] - minY) / cs) + NY * Math.floor((zs[i] + datum - h.minZ) / cs));
  if (coarseSeen.has(key)) fine.push(i);
  else { coarseSeen.add(key); coarse.push(i); }
}
const order = Uint32Array.from([...coarse, ...fine]);
console.log(`coarse prefix: ${coarse.length} points (${Math.ceil(coarse.length / CHUNK)} chunks)`);

let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < N; i++) {
  lo = [Math.min(lo[0], xs[i]), Math.min(lo[1], ys[i]), Math.min(lo[2], zs[i])];
  hi = [Math.max(hi[0], xs[i]), Math.max(hi[1], ys[i]), Math.max(hi[2], zs[i])];
}
const span = hi.map((m, k) => m - lo[k] || 1);
// Chunked so a client can stop after any chunk; each chunk is struct-of-arrays.
const chunks = [];
const outDir = path.dirname(opt.out);
const stem = path.basename(opt.out, '.bin');
for (let start = 0, c = 0; start < N; start += CHUNK, c++) {
  const n = Math.min(CHUNK, N - start);
  const stride = opt.intensity ? 11 : 10;
  const buf = Buffer.alloc(n * stride);
  const pos = new Uint16Array(buf.buffer, buf.byteOffset, n * 3);
  const col = new Uint8Array(buf.buffer, buf.byteOffset + n * 6, n * 3);
  const cl = new Uint8Array(buf.buffer, buf.byteOffset + n * 9, n);
  const it = opt.intensity ? new Uint8Array(buf.buffer, buf.byteOffset + n * 10, n) : null;
  const [ilo, ihi] = intensityRange ?? [0, 1];
  for (let k = 0; k < n; k++) {
    const i = order[start + k];
    pos[k * 3] = Math.round(((xs[i] - lo[0]) / span[0]) * 65535);
    pos[k * 3 + 1] = Math.round(((ys[i] - lo[1]) / span[1]) * 65535);
    pos[k * 3 + 2] = Math.round(((zs[i] - lo[2]) / span[2]) * 65535);
    col[k * 3] = rgb[i * 3];
    col[k * 3 + 1] = rgb[i * 3 + 1];
    col[k * 3 + 2] = rgb[i * 3 + 2];
    cl[k] = cls[i];
    if (it) it[k] = Math.max(0, Math.min(255, Math.round(((inten[i] - ilo) / (ihi - ilo || 1)) * 255)));
  }
  const name = `${stem}-${c}.bin`;
  fs.writeFileSync(path.join(outDir, name), buf);
  chunks.push({ src: name, count: n, bytes: buf.length });
}
const local = (p) => [p[0] - opt.origin[0], p[1] - opt.origin[1], p[2] - datum].map((n) => +n.toFixed(3));
const result = {
  ...(cam
    ? {
        camera: { mode: 'perspective', position: local(cam.eye), target: local(cam.target), fovDeg: cam.fovDeg, designAspect: opt.designAspect },
        adaptive: { nearFt: v, perFt: opt.perFt },
      }
    : {}),
  count: N,
  bounds: { min: lo.map((n) => +n.toFixed(3)), max: hi.map((n) => +n.toFixed(3)) },
  voxelFt: v,
  intensity: opt.intensity,
  coarseCount: coarse.length,
  classCounts,
  chunks,
};
// Stats are PRIVATE provenance (they include the source datum); the manifest copies only local fields.
if (opt.stats) fs.writeFileSync(opt.stats, JSON.stringify({ ...result, sourceDatum: datum, sourceOrigin: opt.origin, intensityRange }, null, 2));
console.log(result);

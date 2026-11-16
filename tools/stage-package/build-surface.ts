// Cut a LandXML TIN to a pinned presentation view and write a stage surface file in a local
// frame. Geometry is the viewer's (same parser, same surface the saved view shows, every face
// kept — faces are only cut to the view, never simplified). The derived boundary (edges used
// by exactly one triangle of the FULL surface) comes along as an index list into the same
// vertices, like the viewer's boundary overlay. Surface colors come from the saved view.
//
// Run with vite-node (resolves the viewer's TypeScript imports):
//   npx vite-node tools/stage-package/build-surface.ts -- --xml surface.xml
//     --view saved.gunters-view.json --origin auto|x,y --out <pkg>/surface.bin --stats surface.json
//     [--encode meshopt|raw] [--max-dist 2500] [--design-aspect 1.6] [--min-aspect 1.3333]
//
// The stats double as the frame file for drape-lines.ts (--points-stats surface.json): they carry
// the local camera plus the PRIVATE source origin/datum.
//
// surface.bin = three sections back to back, lengths in manifest surface.byteLengths
// (V vertices, F faces, B boundary edges):
//   positions  Uint16 × 4 × V    xyz quantized over manifest surface.bounds, w = 0
//   faces      Uint32 × 3 × F
//   boundary   Uint32 × 2 × B
// encoding "meshopt" (default) stores each section with the lossless meshoptimizer codecs
// (vertex buffer / index buffer / index sequence); "raw" stores them as plain little-endian.
import fs from 'node:fs';
import { parseLandXML } from '../../src/core/landxml/parse';
import { boundaryEdges } from '../../src/core/derivedBoundary';
// Tools-only encoder (the site uses the decoder that ships with three).
import { MeshoptEncoder } from 'meshoptimizer';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const opt: Record<string, string> = {};
for (let i = 0; i < argv.length; i += 2) opt[argv[i]!.replace(/^--/, '')] = argv[i + 1]!;
const maxDist = Number(opt['max-dist'] ?? 2500);
const designAspect = Number(opt['design-aspect'] ?? 1.6);
const minAspect = Number(opt['min-aspect'] ?? 4 / 3);

interface SavedView {
  format: string;
  camera: { mode: string; positionWorld: number[]; targetWorld: number[]; framing: number };
  sources: Array<{ id: string; kind: string; name: string }>;
  scene: { exaggeration: number; sunAzimuth: number; sunAltitude: number; activeSurface: string | null };
  surfaces: Array<{
    source: string;
    display: {
      visible: boolean;
      faces: { on: boolean; color: string; opacity: number };
      boundary: { on: boolean; color: string; opacity: number };
    };
  }>;
}
const view = JSON.parse(fs.readFileSync(opt.view!, 'utf8')) as SavedView;
if (view.format !== 'gunters-presentation-view' || view.camera.mode !== 'orbit') throw new Error('view must be a saved 3D (orbit) presentation view');
if (view.scene.exaggeration !== 1) throw new Error('stage surfaces are unexaggerated; save the view at exaggeration 1');
const surfView = view.surfaces.find((s) => s.display.visible) ?? view.surfaces[0];
if (!surfView) throw new Error('saved view has no surface');
const targetName = view.sources.find((s) => s.id === surfView.source)?.name;

let t0 = Date.now();
const { surfaces } = await parseLandXML(fs.readFileSync(opt.xml!, 'utf8'), { fileName: 'surface.xml' });
const surface = surfaces.find((s) => s.name === targetName);
if (!surface) throw new Error(`surface named in the view not found in the XML (has: ${surfaces.map((s) => s.name).join(', ')})`);
if (!surface.indices) throw new Error('surface has no faces');
const P = surface.positions;
const I = surface.indices;
console.log(`surface: ${P.length / 3} pts, ${I.length / 3} faces in ${Date.now() - t0} ms`);
// The viewer also draws file-defined <Boundaries> (hue-rotated); stages do not carry them yet.
if (surface.boundaries.length && surfView.display.boundary.on)
  console.warn(`WARNING: ${surface.boundaries.length} file-defined boundaries are not included`);

// Pinned camera (same frustum test as build-points view mode).
const [ex, ey, ez] = view.camera.positionWorld as [number, number, number];
const [tx, ty, tz] = view.camera.targetWorld as [number, number, number];
const len = Math.hypot(tx - ex, ty - ey, tz - ez);
const fwd = [(tx - ex) / len, (ty - ey) / len, (tz - ez) / len] as const;
const rl = Math.hypot(fwd[0], fwd[1]);
const right = [fwd[1] / rl, -fwd[0] / rl, 0] as const;
const up = [
  right[1] * fwd[2] - right[2] * fwd[1],
  right[2] * fwd[0] - right[0] * fwd[2],
  right[0] * fwd[1] - right[1] * fwd[0],
] as const;
const tanV0 = Math.tan((view.camera.framing * Math.PI) / 360);
const tanH = tanV0 * designAspect * 1.06;
const tanV = Math.max(tanV0, (tanV0 * designAspect) / minAspect) * 1.06;
function inView(x: number, y: number, z: number): boolean {
  const dx = x - ex, dy = y - ey, dz = z - ez;
  const depth = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
  if (depth < 1 || Math.hypot(dx, dy, dz) > maxDist) return false;
  if (Math.abs(dx * right[0] + dy * right[1]) > depth * tanH) return false;
  return Math.abs(dx * up[0] + dy * up[1] + dz * up[2]) <= depth * tanV;
}

// Keep every face with a vertex in view (or whose centroid is in view, for big near faces).
t0 = Date.now();
const nV = P.length / 3;
const vIn = new Uint8Array(nV);
for (let v = 0; v < nV; v++) vIn[v] = inView(P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!) ? 1 : 0;
const remap = new Int32Array(nV).fill(-1);
const keptFaces: number[] = [];
let V = 0;
for (let f = 0; f < I.length; f += 3) {
  const a = I[f]!, b = I[f + 1]!, c = I[f + 2]!;
  if (!vIn[a] && !vIn[b] && !vIn[c]) {
    const cx = (P[a * 3]! + P[b * 3]! + P[c * 3]!) / 3;
    const cy = (P[a * 3 + 1]! + P[b * 3 + 1]! + P[c * 3 + 1]!) / 3;
    const cz = (P[a * 3 + 2]! + P[b * 3 + 2]! + P[c * 3 + 2]!) / 3;
    if (!inView(cx, cy, cz)) continue;
  }
  for (const v of [a, b, c]) {
    if (remap[v] === -1) remap[v] = V++;
    keptFaces.push(remap[v]!);
  }
}
const F = keptFaces.length / 3;

// Derived boundary of the FULL surface, kept where both ends are on kept faces.
const edges = boundaryEdges(I);
const keptEdges: number[] = [];
for (let e = 0; e < edges.length; e += 2) {
  const a = remap[edges[e]!]!, b = remap[edges[e + 1]!]!;
  if (a >= 0 && b >= 0) keptEdges.push(a, b);
}
const B = keptEdges.length / 2;
console.log(`cut: ${V} vertices, ${F} faces, ${B} boundary edges (of ${edges.length / 2}) in ${Date.now() - t0} ms`);

// Local frame: origin from the view target (or given), datum from the kept vertices.
const origin: [number, number] =
  !opt.origin || opt.origin === 'auto'
    ? [Math.round(tx / 10) * 10, Math.round(ty / 10) * 10]
    : (opt.origin.split(',').map(Number) as [number, number]);
const L = new Float64Array(V * 3);
let zMin = Infinity;
for (let v = 0; v < nV; v++) {
  const r = remap[v]!;
  if (r < 0) continue;
  L[r * 3] = P[v * 3]! - origin[0];
  L[r * 3 + 1] = P[v * 3 + 1]! - origin[1];
  L[r * 3 + 2] = P[v * 3 + 2]!;
  zMin = Math.min(zMin, P[v * 3 + 2]!);
}
const datum = Math.floor(zMin / 10) * 10;
const lo = [Infinity, Infinity, Infinity];
const hi = [-Infinity, -Infinity, -Infinity];
for (let r = 0; r < V; r++) {
  L[r * 3 + 2] -= datum;
  for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k]!, L[r * 3 + k]!);
    hi[k] = Math.max(hi[k]!, L[r * 3 + k]!);
  }
}
const span = hi.map((h, k) => h - lo[k]! || 1);
const maxErr = Math.max(...span) / 65535 / 2;
const encoding = opt.encode ?? 'meshopt';
const faces = Uint32Array.from(keptFaces);
let boundary = Uint32Array.from(keptEdges);
// Positions as Uint16 × 4 (w = 0) so the meshopt vertex codec (stride % 4 == 0) can take them.
let quant = new Uint16Array(V * 4);
for (let r = 0; r < V; r++)
  for (let k = 0; k < 3; k++) quant[r * 4 + k] = Math.round(((L[r * 3 + k]! - lo[k]!) / span[k]!) * 65535);
let sections: Uint8Array[];
if (encoding === 'meshopt') {
  // Lossless: reorder triangles for the vertex cache and vertices for fetch order, then encode.
  await MeshoptEncoder.ready;
  const [remapV] = MeshoptEncoder.reorderMesh(faces, true, false);
  const q2 = new Uint16Array(V * 4);
  for (let r = 0; r < V; r++) q2.set(quant.subarray(r * 4, r * 4 + 4), remapV[r]! * 4);
  quant = q2;
  boundary = boundary.map((v) => remapV[v]!);
  sections = [
    MeshoptEncoder.encodeVertexBuffer(new Uint8Array(quant.buffer), V, 8),
    MeshoptEncoder.encodeIndexBuffer(new Uint8Array(faces.buffer), F * 3, 4),
    MeshoptEncoder.encodeIndexSequence(new Uint8Array(boundary.buffer), B * 2, 4),
  ];
} else if (encoding === 'raw') {
  sections = [new Uint8Array(quant.buffer), new Uint8Array(faces.buffer), new Uint8Array(boundary.buffer)];
} else throw new Error('--encode must be meshopt or raw');
const byteLengths = sections.map((b) => b.length);
const buf = Buffer.concat(sections);
fs.writeFileSync(opt.out!, buf);
console.log(`surface.bin: ${(buf.length / 1e6).toFixed(2)} MB ${encoding} [${byteLengths.map((n) => (n / 1e6).toFixed(2)).join(', ')}] (raw would be ${((V * 8 + F * 12 + B * 8) / 1e6).toFixed(2)} MB; max quantization error ${maxErr.toFixed(4)} ft)`);

const local = (p: readonly number[]) => [p[0]! - origin[0], p[1]! - origin[1], p[2]! - datum].map((n) => +n.toFixed(3));
const d = surfView.display;
const result = {
  camera: { mode: 'perspective', position: local([ex, ey, ez]), target: local([tx, ty, tz]), fovDeg: view.camera.framing, designAspect },
  surface: {
    src: opt.out!.split(/[\\/]/).pop(),
    vertexCount: V,
    faceCount: F,
    boundaryCount: B,
    encoding,
    byteLengths,
    bounds: { min: lo.map((n) => +n.toFixed(3)), max: hi.map((n) => +n.toFixed(3)) },
    faces: { color: d.faces.color, opacity: d.faces.opacity, visible: d.faces.on },
    boundary: { color: d.boundary.color, opacity: d.boundary.opacity, visible: d.boundary.on },
    sun: { azimuth: view.scene.sunAzimuth, altitude: view.scene.sunAltitude },
  },
  // XY extent of the kept geometry, for the manifest frame.
  extent: [lo[0], lo[1], hi[0], hi[1]].map((n) => +n!.toFixed(3)),
};
// Stats are PRIVATE provenance (source origin/datum); the manifest copies only local fields.
fs.writeFileSync(opt.stats!, JSON.stringify({ ...result, sourceOrigin: origin, sourceDatum: datum, maxQuantErrFt: maxErr }, null, 2));

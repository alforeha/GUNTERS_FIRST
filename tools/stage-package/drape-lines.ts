// Drape DXF linework onto a LandXML TIN exactly as the viewer does (same parsers, same densify,
// same vertical raycast + DRAPE_OFFSET_FT), then cut it to a pinned view and write a stage
// linework file in the package's local frame. Layers, colors and opacities come from the saved
// presentation view; nothing is filtered by layer.
//
// Run with vite-node (resolves the viewer's TypeScript imports):
//   npx vite-node tools/stage-package/drape-lines.ts -- --xml surface.xml --dxf lines.dxf
//     --view saved.gunters-view.json --points-stats <pkg>-points.json --out <pkg>/lines.bin
//     --stats lines-stats.json [--max-dist 2500] [--design-aspect 1.6] [--min-aspect 1.3333]
//
// lines.bin (little endian, no header; V = vertex count, two vertices per segment):
//   positions  Uint16 × 3 × V   quantized over the linework bounds in the manifest
//   layer      Uint8  × V       index into manifest linework.layers; bit 7 = off-surface
//   far        (Uint32 vertex index, Float32 × 3 local xyz) × farCount
// "Far" vertices are off-surface vertices met before any hit on their layer, which keep their
// native DXF Z like the viewer. They sit far outside the scene, so they are stored at full
// precision instead of stretching the quantization range for every other vertex.
import fs from 'node:fs';
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';
import { parseLandXML } from '../../src/core/landxml/parse';
import { parseDxf } from '../../src/core/dxf/parse';
import { densifyPolyline, DRAPE_OFFSET_FT } from '../../src/viewer/RenderDxf';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const argv = process.argv.slice(2).filter((a) => a !== '--');
const opt: Record<string, string> = {};
for (let i = 0; i < argv.length; i += 2) opt[argv[i]!.replace(/^--/, '')] = argv[i + 1]!;
const maxDist = Number(opt['max-dist'] ?? 2500);
const designAspect = Number(opt['design-aspect'] ?? 1.6);
const minAspect = Number(opt['min-aspect'] ?? 4 / 3);

interface SavedView {
  camera: { mode: string; positionWorld: number[]; targetWorld: number[]; framing: number };
  sources: Array<{ id: string; kind: string; name: string }>;
  scene: { dxfDensify: number };
  dxfs: Array<{
    source: string;
    visible: boolean;
    drapeTarget: string | null;
    zMode: 'drape' | 'native';
    layers: Array<{ name: string; on: boolean; color: string; opacity: number }>;
  }>;
}
const view = JSON.parse(fs.readFileSync(opt.view!, 'utf8')) as SavedView;
const stats = JSON.parse(fs.readFileSync(opt['points-stats']!, 'utf8')) as {
  sourceOrigin: [number, number];
  sourceDatum: number;
};
const dxfView = view.dxfs[0];
if (!dxfView) throw new Error('saved view has no DXF');
const targetName = view.sources.find((s) => s.id === dxfView.drapeTarget)?.name;
const densify = view.scene.dxfDensify;

// Surface (the drape target named in the saved view).
let t0 = Date.now();
const xml = fs.readFileSync(opt.xml!, 'utf8');
const { surfaces } = await parseLandXML(xml, { fileName: 'surface.xml' });
const surface =
  surfaces.find((s) => s.name === targetName) ??
  surfaces.reduce((a, b) => (b.positions.length > a.positions.length ? b : a));
if (!surface.indices) throw new Error('surface has no faces');
console.log(`surface: ${surface.positions.length / 3} pts, ${surface.indices.length / 3} faces (${surface.name === targetName ? 'matched view target' : 'largest'}) in ${Date.now() - t0} ms`);

// Same frame as RenderSurface: rebased XY, unexaggerated Z.
const [ox, oy] = stats.sourceOrigin;
const local = new Float32Array(surface.positions.length);
let zMax = -Infinity;
for (let i = 0; i < local.length; i += 3) {
  local[i] = surface.positions[i]! - ox;
  local[i + 1] = surface.positions[i + 1]! - oy;
  local[i + 2] = surface.positions[i + 2]!;
  zMax = Math.max(zMax, surface.positions[i + 2]!);
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(local, 3));
geometry.setIndex(new THREE.BufferAttribute(surface.indices, 1));
geometry.computeBoundsTree();
const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
mesh.updateMatrixWorld();

// DXF, densified and draped per vertex (RenderDxf.drape semantics, incl. last-known-Z misses).
t0 = Date.now();
const dxf = parseDxf(fs.readFileSync(opt.dxf!, 'utf8'), { fileName: 'lines.dxf' });
const layerIndex = new Map(dxfView.layers.map((l, i) => [l.name, i]));
const raycaster = new THREE.Raycaster();
(raycaster as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
const down = new THREE.Vector3(0, 0, -1);
const origin = new THREE.Vector3();
const zTop = zMax + 100;
const drape = dxfView.zMode === 'drape';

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

const seg: number[] = []; // x,y,z,x,y,z per segment (source frame)
const segLayer: number[] = [];
const far: number[] = []; // per vertex: 1 = native-Z vertex stored at full precision
let totalVerts = 0, misses = 0, unknownLayer = 0;
// RenderDxf keeps the last-known Z per layer batch (entities in file order), not per entity.
const lastZByLayer = new Map<number, number>();
for (const e of dxf.entities) {
  const li = layerIndex.get(e.layer);
  if (li === undefined) {
    unknownLayer++;
    continue;
  }
  const pts = densifyPolyline(e.pts, e.closed, densify);
  const n = pts.length / 3;
  const miss = new Uint8Array(n);
  const native = new Uint8Array(n);
  let lastZ: number | null = lastZByLayer.get(li) ?? null;
  for (let i = 0; i < n; i++) {
    totalVerts++;
    if (!drape) continue;
    origin.set(pts[i * 3]! - ox, pts[i * 3 + 1]! - oy, zTop);
    raycaster.set(origin, down);
    const hit = raycaster.intersectObject(mesh, false)[0];
    if (hit) {
      pts[i * 3 + 2] = hit.point.z + DRAPE_OFFSET_FT;
      lastZ = pts[i * 3 + 2]!;
    } else {
      if (lastZ === null) native[i] = 1;
      pts[i * 3 + 2] = lastZ ?? pts[i * 3 + 2]!;
      miss[i] = 1;
      misses++;
    }
  }
  if (lastZ !== null) lastZByLayer.set(li, lastZ);
  for (let i = 0; i + 1 < n; i++) {
    const a = i * 3, b = (i + 1) * 3;
    if (!inView(pts[a]!, pts[a + 1]!, pts[a + 2]!) && !inView(pts[b]!, pts[b + 1]!, pts[b + 2]!)) continue;
    seg.push(pts[a]!, pts[a + 1]!, pts[a + 2]!, pts[b]!, pts[b + 1]!, pts[b + 2]!);
    segLayer.push(li | (miss[i] || miss[i + 1] ? 0x80 : 0));
    far.push(native[i]!, native[i + 1]!);
  }
}
console.log(`dxf: ${dxf.entities.length} entities, ${totalVerts} draped vertices (${misses} off-surface, ${unknownLayer} entities on layers not in the view) in ${Date.now() - t0} ms`);

// Local frame (same origin and datum as the points), quantized.
const V = seg.length / 3;
const lo = [Infinity, Infinity, Infinity];
const hi = [-Infinity, -Infinity, -Infinity];
const L = new Float64Array(seg.length);
for (let i = 0; i < V; i++) {
  L[i * 3] = seg[i * 3]! - ox;
  L[i * 3 + 1] = seg[i * 3 + 1]! - oy;
  L[i * 3 + 2] = seg[i * 3 + 2]! - stats.sourceDatum;
  if (far[i]) continue;
  for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k]!, L[i * 3 + k]!);
    hi[k] = Math.max(hi[k]!, L[i * 3 + k]!);
  }
}
const span = hi.map((h, k) => h - lo[k]! || 1);
const farIdx = far.flatMap((x, i) => (x ? [i] : []));
const buf = Buffer.alloc(V * 7 + farIdx.length * 16);
const pos = new Uint16Array(buf.buffer, buf.byteOffset, V * 3);
const lay = new Uint8Array(buf.buffer, buf.byteOffset + V * 6, V);
for (let i = 0; i < V; i++) {
  for (let k = 0; k < 3; k++)
    pos[i * 3 + k] = far[i] ? 0 : Math.round(((L[i * 3 + k]! - lo[k]!) / span[k]!) * 65535);
  lay[i] = segLayer[i >> 1]!;
}
farIdx.forEach((v, j) => {
  const o = V * 7 + j * 16;
  buf.writeUInt32LE(v, o);
  for (let k = 0; k < 3; k++) buf.writeFloatLE(L[v * 3 + k]!, o + 4 + k * 4);
});
fs.writeFileSync(opt.out!, buf);
const perLayer: Record<string, number> = {};
for (const l of segLayer) {
  const name = dxfView.layers[l & 0x7f]!.name;
  perLayer[name] = (perLayer[name] ?? 0) + 1;
}
const result = {
  src: opt.out!.split(/[\\/]/).pop(),
  vertexCount: V,
  farCount: farIdx.length,
  bounds: { min: lo.map((n) => +n.toFixed(3)), max: hi.map((n) => +n.toFixed(3)) },
  layers: dxfView.layers.map(({ name, on, color, opacity }) => ({ name, on, color, opacity })),
  visible: dxfView.visible,
  offSurfaceSegments: segLayer.filter((l) => l & 0x80).length,
};
fs.writeFileSync(opt.stats!, JSON.stringify({ ...result, perLayerSegments: perLayer, densifyFt: densify }, null, 2));
console.log(`lines: ${V / 2} segments, ${farIdx.length} far vertices, z step ${(span[2]! / 65535).toFixed(4)} ft, ${(buf.length / 1e6).toFixed(2)} MB`, perLayer);

// Extract densely sampled 2D points from the line/polyline/arc entities on chosen DXF layers.
// Usage: node dxf-layer-points.mjs <file.dxf> <out.json> <layer> [layer ...]
// Output is PRIVATE: it holds source coordinates. Used only to register plotted sheets.
import fs from 'node:fs';
import DxfParser from 'dxf-parser';

const [file, out, ...layers] = process.argv.slice(2);
const dxf = new DxfParser().parseSync(fs.readFileSync(file, 'utf8'));
const want = new Set(layers);
const STEP = 0.5; // ft between samples
const pts = [];
const types = {};

function segment(a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.ceil(len / STEP));
  for (let i = 0; i <= n; i++) pts.push([a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n]);
}

for (const e of dxf.entities) {
  if (!want.has(e.layer)) continue;
  types[e.type] = (types[e.type] ?? 0) + 1;
  if (e.type === 'LINE') segment(e.vertices[0], e.vertices[1]);
  else if (e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') {
    const v = e.vertices;
    for (let i = 0; i + 1 < v.length; i++) segment(v[i], v[i + 1]);
    if (e.shape && v.length > 2) segment(v[v.length - 1], v[0]);
  } else if (e.type === 'ARC' || e.type === 'CIRCLE') {
    const a0 = e.type === 'ARC' ? e.startAngle : 0;
    let a1 = e.type === 'ARC' ? e.endAngle : Math.PI * 2;
    if (a1 < a0) a1 += Math.PI * 2;
    const n = Math.max(4, Math.ceil(((a1 - a0) * e.radius) / STEP));
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      pts.push([e.center.x + e.radius * Math.cos(t), e.center.y + e.radius * Math.sin(t)]);
    }
  }
}
fs.writeFileSync(out, JSON.stringify({ layers, types, points: pts }));
const xs = pts.map((p) => p[0]);
const ys = pts.map((p) => p[1]);
console.log(types, pts.length, 'bbox', Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));

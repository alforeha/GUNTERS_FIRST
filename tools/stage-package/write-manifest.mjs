// Assemble manifest.json for a stage package from an authored stage file plus the build outputs.
// Usage: node write-manifest.mjs <stage.json> <points-stats.json|-> <package-dir> [lines-stats.json|-]
//                                [--surface surface-stats.json]
// Pass "-" for the points stats on a surface-only stage (the surface stats then supply the camera).
// stage.json holds only LOCAL-frame values and public copy (see src/portfolio/stage/manifest.ts).
// Only whitelisted fields are copied from the private points stats, so source datum/origin never
// reach the manifest.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = args.indexOf('--surface');
const surfaceFile = flag >= 0 ? args.splice(flag, 2)[1] : null;
const [stageFile, statsFile, dir, linesFile] = args;
const read = (file) => (file && file !== '-' ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const lines = read(linesFile);
const stage = JSON.parse(fs.readFileSync(stageFile, 'utf8'));
const stats = read(statsFile);
const surf = read(surfaceFile);
if (!stats && !surf) throw new Error('need points stats or --surface stats');
const frameStats = stats ?? surf;
const overlaysFile = path.join(`${dir}.build`, 'overlays.json');
const built = fs.existsSync(overlaysFile) ? JSON.parse(fs.readFileSync(overlaysFile, 'utf8')) : [];
const stillsFile = path.join(`${dir}.build`, 'stills.json');
const stills = fs.existsSync(stillsFile) ? JSON.parse(fs.readFileSync(stillsFile, 'utf8')) : [];

const overlays = (stage.overlays ?? []).map((o) => {
  const b = built.find((x) => x.id === o.id);
  if (!b) throw new Error(`overlay ${o.id} was not built`);
  return { id: o.id, kind: o.kind, label: o.label, src: b.src, width: b.width, height: b.height, opacity: o.opacity, tint: o.tint ?? null };
});

const manifest = {
  format: 'gunters-stage-package',
  version: 1,
  id: stage.id,
  title: stage.title,
  frame: {
    units: 'ft',
    extent: stage.extent ?? (stats ? [stats.bounds.min[0], stats.bounds.min[1], stats.bounds.max[0], stats.bounds.max[1]] : surf.extent),
  },
  // A pinned view comes from the view-mode point or surface build (already in the local frame).
  camera: stage.camera === 'from-view' ? frameStats.camera : { mode: 'top', contain: stage.contain },
  controls: stage.controls ?? { seam: true, colorModes: [], lineworkToggle: false },
  ...(surf
    ? {
        surface: {
          label: stage.surfaceLabel ?? 'Surface',
          ...Object.fromEntries(
            ['src', 'encoding', 'byteLengths', 'vertexCount', 'faceCount', 'boundaryCount', 'bounds', 'faces', 'boundary', 'sun'].map((k) => [k, surf.surface[k]]),
          ),
        },
      }
    : {}),
  ...(stats ? { points: {
    count: stats.count,
    bounds: stats.bounds,
    spacingFt: stats.voxelFt,
    ...(stats.intensity ? { intensity: true } : {}),
    ...(stats.adaptive ? { adaptive: stats.adaptive } : {}),
    chunks: stats.chunks.map((c) => ({ src: c.src, count: c.count })),
    budget: stage.budget,
    colorMode: stage.colorMode,
    classes: stage.classes,
    defaultClasses: stage.defaultClasses,
  } } : {}),
  ...(lines
    ? {
        linework: {
          label: stage.lineworkLabel ?? 'Linework',
          src: lines.src,
          vertexCount: lines.vertexCount,
          ...(lines.farCount ? { farCount: lines.farCount } : {}),
          bounds: lines.bounds,
          layers: lines.layers.map(({ name, on, color, opacity }) => ({ name, on, color, opacity })),
          visible: stage.lineworkVisible ?? lines.visible,
        },
      }
    : {}),
  overlays,
  defaultOverlay: stage.defaultOverlay ?? null,
  reveal: { initial: stage.revealInitial ?? 0.5, side: 'left' },
  labels: { base: stage.baseLabel ?? 'Point cloud' },
  stills,
  caption: stage.caption,
};
fs.writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest: ${manifest.points?.count ?? 0} points, ${manifest.surface?.faceCount ?? 0} faces, ${overlays.length} overlays, ${stills.length} stills`);

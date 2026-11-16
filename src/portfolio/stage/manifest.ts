/**
 * Public stage package contract (format `gunters-stage-package`, version 1).
 *
 * A package is a folder with this manifest plus the assets it names by relative path. Every
 * coordinate is in a LOCAL frame (feet, x east, y north, z up from a plain datum). The manifest
 * never carries source file names, survey coordinates, or source elevations.
 */

export type StageColorMode = 'rgb' | 'class' | 'intensity';
export type OverlayKind = 'pdf' | 'image';

export interface StageClass {
  code: number;
  label: string;
  /** Display color for class color mode, #rrggbb. */
  color: string;
}

export interface StagePointChunk {
  src: string;
  count: number;
}

export interface StageOverlay {
  id: string;
  /** What the overlay was derived from; drives labelling only. */
  kind: OverlayKind;
  label: string;
  src: string;
  width: number;
  height: number;
  /** Fixed, readable opacity. The reveal slider never changes it. */
  opacity: number;
  /** Optional tint for single-color linework (uses image alpha as coverage). */
  tint: string | null;
}

export interface StageStill {
  /** Aspect label, e.g. '16:10' or '4:3'. */
  aspect: string;
  width: number;
  height: number;
  /** The default view (point cloud in true color, or a surface stage as it opens). */
  base: string;
  /** Point cloud with the overlay applied across the whole frame (seam stages). */
  overlay?: string;
  /** Point cloud in class colors (color-toggle stages). */
  classified?: string;
  /** Point cloud in intensity (color-toggle stages). */
  intensity?: string;
}

export interface StageLineLayer {
  name: string;
  on: boolean;
  /** #rrggbb */
  color: string;
  opacity: number;
}

/** Linework draped in the viewer and cut to the stage view (see drape-lines.ts). */
export interface StageLinework {
  label: string;
  src: string;
  vertexCount: number;
  /** Vertices stored at full precision after the layer bytes (far outside the bounds). */
  farCount?: number;
  /** Local bounds used to dequantize Uint16 positions. */
  bounds: { min: Vec3; max: Vec3 };
  layers: StageLineLayer[];
  /** Shown when the stage opens. */
  visible: boolean;
}

export type Vec3 = [number, number, number];

export interface StageSurfaceStyle {
  /** #rrggbb */
  color: string;
  opacity: number;
  visible: boolean;
}

/** A TIN cut to the stage view (see build-surface.ts). Every face in view is kept. */
export interface StageSurface {
  label: string;
  src: string;
  /** "meshopt": lossless meshoptimizer codecs per section; "raw": plain little endian. */
  encoding: 'meshopt' | 'raw';
  /** Byte lengths of the positions, faces and boundary sections, in file order. */
  byteLengths: [number, number, number];
  vertexCount: number;
  faceCount: number;
  /** Derived outer-boundary edges (index pairs into the same vertices). */
  boundaryCount: number;
  /** Local bounds used to dequantize Uint16 positions. */
  bounds: { min: Vec3; max: Vec3 };
  faces: StageSurfaceStyle;
  boundary: StageSurfaceStyle;
  /** Hillshade light, as in the viewer: compass azimuth and altitude in degrees. */
  sun: { azimuth: number; altitude: number };
}

export interface StagePoints {
  count: number;
  /** Local bounds used to dequantize Uint16 positions. */
  bounds: { min: Vec3; max: Vec3 };
  spacingFt: number;
  /** Chunks carry an intensity byte per point (11 bytes per point instead of 10). */
  intensity?: boolean;
  /** View-cut packages: spacing grows with range as max(nearFt, range * perFt). */
  adaptive?: { nearFt: number; perFt: number };
  chunks: StagePointChunk[];
  /** Number of chunks to load by device class. */
  budget: { compact: number; full: number };
  colorMode: StageColorMode;
  classes: StageClass[];
  /** Classes visible when the stage opens. */
  defaultClasses: number[];
}

export type StageCamera =
  | {
      mode: 'top';
      /** Local rectangle the view must contain at any aspect, [minX, minY, maxX, maxY]. */
      contain: [number, number, number, number];
    }
  | {
      /** A pinned eye and look-at point (z up), authored in the viewer. */
      mode: 'perspective';
      position: Vec3;
      target: Vec3;
      /** Vertical field of view at `designAspect`. */
      fovDeg: number;
      /** Narrower stages widen the vertical field so the horizontal field is kept. */
      designAspect: number;
    };

export interface StageControls {
  /** Overlay reveal seam (needs an overlay). */
  seam: boolean;
  /** Point color modes offered as a switch (none or one = no switch). */
  colorModes: StageColorMode[];
  /** On/off control for the linework layer (needs linework). */
  lineworkToggle: boolean;
  /** On/off control for the surface (needs a surface). */
  surfaceToggle?: boolean;
}

export interface StagePackage {
  format: 'gunters-stage-package';
  version: 1;
  id: string;
  title: string;
  frame: {
    units: 'ft';
    /** Local extent of the overlay rasters, [minX, minY, maxX, maxY]. */
    extent: [number, number, number, number];
  };
  camera: StageCamera;
  /** Defaults to a seam without a color toggle. */
  controls?: StageControls;
  /** A stage shows a point cloud, a surface, or both. */
  points?: StagePoints;
  surface?: StageSurface;
  linework?: StageLinework;
  /** May be empty when the stage has no seam. */
  overlays: StageOverlay[];
  defaultOverlay: string | null;
  reveal: {
    /** Initial seam position as a fraction of stage width; overlay shows left of the seam. */
    initial: number;
    side: 'left';
  };
  labels: { base: string };
  stills: StageStill[];
  caption: string;
}

const HEX = /^#[0-9a-f]{6}$/i;

function fail(message: string): never {
  throw new Error(`stage package: ${message}`);
}

function isRelativeAsset(src: unknown): src is string {
  return (
    typeof src === 'string' && src.length > 0 && !/^[a-z]+:|^\/|\\|(^|\/)\.\.(\/|$)/i.test(src)
  );
}

function finiteTuple(value: unknown, length: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n))
  );
}

/** Validate an untrusted manifest. Rejects absolute or parent-relative asset paths. */
export function parseStagePackage(raw: unknown): StagePackage {
  if (!raw || typeof raw !== 'object') fail('manifest is not an object');
  const m = raw as StagePackage;
  if (m.format !== 'gunters-stage-package') fail('unknown format');
  if (m.version !== 1) fail(`unsupported version ${String(m.version)}`);
  if (!m.id || typeof m.id !== 'string') fail('missing id');
  if (!finiteTuple(m.frame?.extent, 4)) fail('frame.extent must be four numbers');
  const cam = m.camera;
  if (cam?.mode === 'top') {
    if (!finiteTuple(cam.contain, 4)) fail('top camera needs a contain rectangle');
  } else if (cam?.mode === 'perspective') {
    if (!finiteTuple(cam.position, 3) || !finiteTuple(cam.target, 3))
      fail('perspective camera needs position and target');
    if (!(cam.fovDeg > 1 && cam.fovDeg < 150)) fail('perspective fovDeg out of range');
    if (!(cam.designAspect > 0)) fail('perspective designAspect invalid');
  } else fail('camera mode must be top or perspective');
  const controls = stageControls(m);
  const p = m.points;
  const sf = m.surface;
  if (!p && !sf) fail('a stage needs points or a surface');
  const modes: StageColorMode[] = !p
    ? []
    : p.intensity
      ? ['rgb', 'class', 'intensity']
      : ['rgb', 'class'];
  if (p) {
    if (!finiteTuple(p.bounds?.min, 3) || !finiteTuple(p.bounds?.max, 3))
      fail('points.bounds invalid');
    if (!Array.isArray(p.chunks) || p.chunks.length === 0) fail('points.chunks empty');
    for (const c of p.chunks) {
      if (!isRelativeAsset(c.src)) fail(`point chunk path not relative: ${String(c.src)}`);
      if (!Number.isInteger(c.count) || c.count <= 0) fail('point chunk count invalid');
    }
    if (!modes.includes(p.colorMode)) fail('points.colorMode invalid');
    if (
      !Array.isArray(p.classes) ||
      p.classes.some(
        (c) => !Number.isInteger(c.code) || c.code < 0 || c.code > 255 || !HEX.test(c.color),
      )
    ) {
      fail('points.classes invalid');
    }
    if (p.adaptive && !(p.adaptive.nearFt > 0 && p.adaptive.perFt > 0))
      fail('points.adaptive invalid');
  }
  if (!Array.isArray(controls.colorModes) || controls.colorModes.some((c) => !modes.includes(c)))
    fail('controls.colorModes invalid for this package');
  if (sf) {
    if (!isRelativeAsset(sf.src)) fail(`surface path not relative: ${String(sf.src)}`);
    if (sf.encoding !== 'meshopt' && sf.encoding !== 'raw') fail('surface encoding invalid');
    const counts = [sf.vertexCount, sf.faceCount, sf.boundaryCount];
    if (!counts.every((n) => Number.isInteger(n) && n >= 0) || !sf.vertexCount || !sf.faceCount)
      fail('surface counts invalid');
    if (
      !finiteTuple(sf.byteLengths, 3) ||
      sf.byteLengths.some((n) => !Number.isInteger(n) || n < 0)
    )
      fail('surface byteLengths invalid');
    if (!finiteTuple(sf.bounds?.min, 3) || !finiteTuple(sf.bounds?.max, 3))
      fail('surface bounds invalid');
    for (const st of [sf.faces, sf.boundary])
      if (!st || !HEX.test(st.color) || !(st.opacity >= 0 && st.opacity <= 1))
        fail('surface style invalid');
    if (!(typeof sf.sun?.azimuth === 'number' && sf.sun.altitude >= 0 && sf.sun.altitude <= 90))
      fail('surface sun invalid');
  } else if (controls.surfaceToggle) fail('a surface toggle needs a surface');
  const lw = m.linework;
  if (lw) {
    if (!isRelativeAsset(lw.src)) fail(`linework path not relative: ${String(lw.src)}`);
    if (!Number.isInteger(lw.vertexCount) || lw.vertexCount < 0 || lw.vertexCount % 2)
      fail('linework vertexCount invalid');
    const far = lw.farCount ?? 0;
    if (!(Number.isInteger(far) && far >= 0 && far <= lw.vertexCount))
      fail('linework farCount invalid');
    if (!finiteTuple(lw.bounds?.min, 3) || !finiteTuple(lw.bounds?.max, 3))
      fail('linework bounds invalid');
    if (
      !Array.isArray(lw.layers) ||
      lw.layers.length > 127 ||
      lw.layers.some((l) => !HEX.test(l.color) || !(l.opacity >= 0 && l.opacity <= 1))
    )
      fail('linework layers invalid');
  } else if (controls.lineworkToggle) fail('a linework toggle needs linework');
  if (!Array.isArray(m.overlays)) fail('overlays missing');
  if (controls.seam && m.overlays.length === 0) fail('a seam stage needs an overlay');
  for (const o of m.overlays) {
    if (!isRelativeAsset(o.src)) fail(`overlay path not relative: ${String(o.src)}`);
    if (!(o.opacity > 0 && o.opacity <= 1)) fail('overlay opacity must be in (0, 1]');
    if (o.tint !== null && !HEX.test(o.tint)) fail('overlay tint must be #rrggbb or null');
  }
  if (m.defaultOverlay !== null && !m.overlays.some((o) => o.id === m.defaultOverlay))
    fail('defaultOverlay not found');
  if (controls.seam && m.defaultOverlay === null) fail('a seam stage needs a defaultOverlay');
  if (!(m.reveal?.initial >= 0 && m.reveal.initial <= 1))
    fail('reveal.initial must be within [0, 1]');
  for (const s of m.stills ?? []) {
    const paths = [s.base, s.overlay, s.classified, s.intensity].filter((x) => x !== undefined);
    if (!paths.every(isRelativeAsset)) fail('still paths must be relative');
    if (controls.seam && s.overlay === undefined) fail('seam stills need an overlay image');
  }
  return m;
}

export function stageControls(pkg: Pick<StagePackage, 'controls'>): StageControls {
  return pkg.controls ?? { seam: true, colorModes: [], lineworkToggle: false };
}

/** The still image for a color mode (true color when that mode has no still). */
export function stillImage(still: StageStill, mode: StageColorMode): string {
  if (mode === 'class') return still.classified ?? still.base;
  if (mode === 'intensity') return still.intensity ?? still.base;
  return still.base;
}

/** Vertical field of view (degrees) for a perspective stage at the given aspect (w / h). */
export function perspectiveFov(fovDeg: number, designAspect: number, aspect: number): number {
  if (aspect >= designAspect) return fovDeg;
  const t = (Math.tan((fovDeg * Math.PI) / 360) * designAspect) / aspect;
  return (Math.atan(t) * 360) / Math.PI;
}

/** Chunks to load: `compact` for small stages, `full` otherwise; never more than exist. */
export function chunksForBudget(pkg: StagePackage, compact: boolean): StagePointChunk[] {
  if (!pkg.points) return [];
  const n = compact ? pkg.points.budget.compact : pkg.points.budget.full;
  return pkg.points.chunks.slice(0, Math.max(1, Math.min(n, pkg.points.chunks.length)));
}

/** Local bounds of everything the stage draws (points and/or surface). */
export function sceneBounds(pkg: StagePackage): { min: Vec3; max: Vec3 } {
  const boxes = [pkg.points?.bounds, pkg.surface?.bounds].filter((b) => b !== undefined);
  const pick = (f: (...n: number[]) => number, side: 'min' | 'max') =>
    [0, 1, 2].map((k) => f(...boxes.map((b) => b[side][k]!))) as Vec3;
  return { min: pick(Math.min, 'min'), max: pick(Math.max, 'max') };
}

/** '#rrggbb' as 0–1 channels with no color-space conversion (stage shaders write them as is). */
export function hexChannels(hex: string): Vec3 {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Orthographic half-extents that contain `rect` in a viewport of the given aspect (w / h). */
export function containFrame(rect: [number, number, number, number], aspect: number) {
  const [minX, minY, maxX, maxY] = rect;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  let halfW = (maxX - minX) / 2;
  let halfH = (maxY - minY) / 2;
  if (halfW / halfH > aspect) halfH = halfW / aspect;
  else halfW = halfH * aspect;
  return { cx, cy, halfW, halfH };
}

/** Pick the still whose aspect is closest to the stage aspect. */
export function stillForAspect(pkg: StagePackage, aspect: number): StageStill | null {
  let best: StageStill | null = null;
  let bestDiff = Infinity;
  for (const s of pkg.stills) {
    const diff = Math.abs(Math.log(s.width / s.height / aspect));
    if (diff < bestDiff) {
      best = s;
      bestDiff = diff;
    }
  }
  return best;
}

/** Split one decoded chunk buffer (see tools/stage-package/build-points.mjs). */
export function decodePointChunk(buffer: ArrayBuffer, count: number, intensity = false) {
  if (buffer.byteLength !== count * (intensity ? 11 : 10))
    fail(`chunk size ${buffer.byteLength} does not match ${count} points`);
  return {
    positions: new Uint16Array(buffer, 0, count * 3),
    colors: new Uint8Array(buffer, count * 6, count * 3),
    classes: new Uint8Array(buffer, count * 9, count),
    intensity: intensity ? new Uint8Array(buffer, count * 10, count) : null,
  };
}

/**
 * Decode a linework buffer (see tools/stage-package/drape-lines.ts) to local Float32 positions.
 * Layer bit 7 = off-surface. Far vertices replace their quantized placeholder at full precision.
 */
export function decodeLinework(
  buffer: ArrayBuffer,
  linework: Pick<StageLinework, 'vertexCount' | 'farCount' | 'bounds'>,
) {
  const V = linework.vertexCount;
  const farCount = linework.farCount ?? 0;
  if (buffer.byteLength !== V * 7 + farCount * 16)
    fail(`linework size ${buffer.byteLength} does not match ${V} vertices + ${farCount} far`);
  const q = new Uint16Array(buffer, 0, V * 3);
  const { min, max } = linework.bounds;
  const scale = [0, 1, 2].map((k) => (max[k]! - min[k]!) / 65535);
  const positions = new Float32Array(V * 3);
  for (let i = 0; i < V * 3; i++) positions[i] = min[i % 3]! + q[i]! * scale[i % 3]!;
  const tail = new DataView(buffer, V * 7);
  for (let j = 0; j < farCount; j++) {
    const v = tail.getUint32(j * 16, true);
    if (v >= V) fail('linework far vertex out of range');
    for (let k = 0; k < 3; k++) positions[v * 3 + k] = tail.getFloat32(j * 16 + 4 + k * 4, true);
  }
  return { positions, layers: new Uint8Array(buffer, V * 6, V) };
}

/** The positions, faces and boundary sections of a surface buffer, checked against the manifest. */
export function splitSurface(buffer: ArrayBuffer, surface: Pick<StageSurface, 'byteLengths'>) {
  const [a, b, c] = surface.byteLengths;
  if (buffer.byteLength !== a + b + c)
    fail(`surface size ${buffer.byteLength} does not match its sections`);
  return [
    new Uint8Array(buffer, 0, a),
    new Uint8Array(buffer, a, b),
    new Uint8Array(buffer, a + b, c),
  ] as const;
}

/** Local Float32 positions from Uint16 × 4 quantized surface vertices (w unused). */
export function dequantizeSurface(
  quant: Uint16Array,
  surface: Pick<StageSurface, 'vertexCount' | 'bounds'>,
): Float32Array {
  const V = surface.vertexCount;
  if (quant.length !== V * 4) fail('surface positions size mismatch');
  const { min, max } = surface.bounds;
  const scale = [0, 1, 2].map((k) => (max[k]! - min[k]!) / 65535);
  const out = new Float32Array(V * 3);
  for (let v = 0; v < V; v++)
    for (let k = 0; k < 3; k++) out[v * 3 + k] = min[k]! + quant[v * 4 + k]! * scale[k]!;
  return out;
}

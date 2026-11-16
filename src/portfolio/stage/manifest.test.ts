import { describe, expect, it } from 'vitest';
import {
  chunksForBudget,
  containFrame,
  decodeLinework,
  decodePointChunk,
  dequantizeSurface,
  hexChannels,
  parseStagePackage,
  perspectiveFov,
  sceneBounds,
  splitSurface,
  stageControls,
  stillForAspect,
  stillImage,
  type StagePackage,
} from './manifest';

function sample(): StagePackage {
  return {
    format: 'gunters-stage-package',
    version: 1,
    id: 'demo',
    title: 'Demo',
    frame: { units: 'ft', extent: [-100, -50, 100, 50] },
    camera: { mode: 'top', contain: [-90, -40, 90, 40] },
    points: {
      count: 30,
      bounds: { min: [-100, -50, 0], max: [100, 50, 20] },
      spacingFt: 1,
      chunks: [
        { src: 'points-0.bin', count: 10 },
        { src: 'points-1.bin', count: 10 },
        { src: 'points-2.bin', count: 10 },
      ],
      budget: { compact: 1, full: 2 },
      colorMode: 'rgb',
      classes: [
        { code: 2, label: 'Ground', color: '#c08a4a' },
        { code: 1, label: 'Unclassified', color: '#8fb3c9' },
      ],
      defaultClasses: [1, 2],
    },
    overlays: [
      {
        id: 'ortho',
        kind: 'pdf',
        label: 'Ortho sheet',
        src: 'overlay.webp',
        width: 400,
        height: 200,
        opacity: 0.65,
        tint: null,
      },
    ],
    defaultOverlay: 'ortho',
    reveal: { initial: 0.5, side: 'left' },
    labels: { base: 'Point cloud' },
    stills: [
      { aspect: '16:10', width: 1600, height: 1000, base: 'a.webp', overlay: 'b.webp' },
      { aspect: '4:3', width: 1200, height: 900, base: 'c.webp', overlay: 'd.webp' },
    ],
    caption: 'Draft',
  };
}

describe('parseStagePackage', () => {
  it('accepts a valid package', () => {
    expect(parseStagePackage(JSON.parse(JSON.stringify(sample()))).id).toBe('demo');
  });

  it.each([
    '/abs/points.bin',
    '../points.bin',
    'a/../../points.bin',
    'https://x.test/p.bin',
    'C:\\p.bin',
    'data:abc',
  ])('rejects non-relative asset path %s', (src) => {
    const pkg = sample();
    pkg.points!.chunks[0]!.src = src;
    expect(() => parseStagePackage(pkg)).toThrow(/relative/);
  });

  it('rejects an unknown default overlay and bad opacity or tint', () => {
    expect(() => parseStagePackage({ ...sample(), defaultOverlay: 'nope' })).toThrow(
      /defaultOverlay/,
    );
    const op = sample();
    op.overlays[0]!.opacity = 0;
    expect(() => parseStagePackage(op)).toThrow(/opacity/);
    const tint = sample();
    tint.overlays[0]!.tint = 'white';
    expect(() => parseStagePackage(tint)).toThrow(/tint/);
  });

  it('rejects other formats and versions', () => {
    expect(() => parseStagePackage({ ...sample(), format: 'x' })).toThrow(/format/);
    expect(() => parseStagePackage({ ...sample(), version: 2 })).toThrow(/version/);
  });
});

function pinnedSample(): StagePackage {
  const pkg = sample();
  pkg.camera = {
    mode: 'perspective',
    position: [-160, 160, 90],
    target: [0, 0, 0],
    fovDeg: 50,
    designAspect: 1.6,
  };
  pkg.controls = { seam: false, colorModes: ['rgb', 'class'], lineworkToggle: false };
  pkg.overlays = [];
  pkg.defaultOverlay = null;
  pkg.points!.adaptive = { nearFt: 0.15, perFt: 0.0018 };
  pkg.stills = [
    { aspect: '16:10', width: 1600, height: 1000, base: 'a.webp', classified: 'b.webp' },
  ];
  return pkg;
}

describe('pinned-view packages', () => {
  it('accepts a perspective stage with a color toggle and no overlay', () => {
    const pkg = parseStagePackage(JSON.parse(JSON.stringify(pinnedSample())));
    expect(pkg.camera.mode).toBe('perspective');
    expect(stageControls(pkg).colorModes).toEqual(['rgb', 'class']);
  });

  it('defaults older packages to a seam stage', () => {
    expect(stageControls(sample())).toEqual({ seam: true, colorModes: [], lineworkToggle: false });
  });

  it('rejects a broken perspective camera or adaptive spacing', () => {
    const noTarget = pinnedSample();
    (noTarget.camera as { target: unknown }).target = [0, 0];
    expect(() => parseStagePackage(noTarget)).toThrow(/position and target/);
    const fov = pinnedSample();
    (fov.camera as { fovDeg: number }).fovDeg = 0;
    expect(() => parseStagePackage(fov)).toThrow(/fovDeg/);
    const adaptive = pinnedSample();
    adaptive.points!.adaptive = { nearFt: 0, perFt: 0.001 };
    expect(() => parseStagePackage(adaptive)).toThrow(/adaptive/);
  });

  it('requires an overlay and overlay stills only when the seam is on', () => {
    const seamless = pinnedSample();
    seamless.controls = { seam: true, colorModes: ['rgb', 'class'], lineworkToggle: false };
    expect(() => parseStagePackage(seamless)).toThrow(/seam stage needs an overlay/);
    const stills = sample();
    delete stills.stills[0]!.overlay;
    expect(() => parseStagePackage(stills)).toThrow(/overlay image/);
    const badPath = pinnedSample();
    badPath.stills[0]!.classified = '../x.webp';
    expect(() => parseStagePackage(badPath)).toThrow(/relative/);
  });

  it('offers intensity only when the chunks carry it', () => {
    const pkg = pinnedSample();
    pkg.controls!.colorModes = ['rgb', 'class', 'intensity'];
    expect(() => parseStagePackage(pkg)).toThrow(/colorModes/);
    pkg.points!.intensity = true;
    expect(parseStagePackage(pkg).points!.intensity).toBe(true);
  });

  it('validates linework and its toggle', () => {
    const pkg = pinnedSample();
    pkg.controls!.lineworkToggle = true;
    expect(() => parseStagePackage(pkg)).toThrow(/linework toggle needs linework/);
    pkg.linework = {
      label: 'Linework',
      src: 'lines.bin',
      vertexCount: 4,
      bounds: { min: [0, 0, 0], max: [1, 1, 1] },
      layers: [{ name: 'A', on: true, color: '#ffffff', opacity: 1 }],
      visible: true,
    };
    expect(parseStagePackage(pkg).linework?.layers).toHaveLength(1);
    pkg.linework.vertexCount = 3;
    expect(() => parseStagePackage(pkg)).toThrow(/vertexCount/);
    pkg.linework.vertexCount = 4;
    pkg.linework.src = '/lines.bin';
    expect(() => parseStagePackage(pkg)).toThrow(/relative/);
  });

  it('picks the still for each color mode, falling back to true color', () => {
    const still = { aspect: '16:10', width: 16, height: 10, base: 'a', classified: 'b' };
    expect(stillImage(still, 'class')).toBe('b');
    expect(stillImage(still, 'intensity')).toBe('a');
    expect(stillImage({ ...still, intensity: 'c' }, 'intensity')).toBe('c');
  });

  it('decodes intensity chunks and linework buffers', () => {
    const n = 2;
    const buf = new ArrayBuffer(n * 11);
    new Uint8Array(buf, n * 10, n).set([7, 200]);
    expect(Array.from(decodePointChunk(buf, n, true).intensity!)).toEqual([7, 200]);
    expect(() => decodePointChunk(buf, n)).toThrow(/does not match/);
    const lines = new ArrayBuffer(4 * 7);
    new Uint16Array(lines, 0, 12).set([0, 0, 0, 65535, 65535, 65535]);
    new Uint8Array(lines, 24, 4).set([0, 0, 129, 129]);
    const decoded = decodeLinework(lines, {
      vertexCount: 4,
      bounds: { min: [0, 0, 0], max: [10, 20, 30] },
    });
    expect(Array.from(decoded.layers)).toEqual([0, 0, 129, 129]);
    expect(Array.from(decoded.positions.slice(0, 6))).toEqual([0, 0, 0, 10, 20, 30]);
    expect(() =>
      decodeLinework(lines, { vertexCount: 2, bounds: { min: [0, 0, 0], max: [1, 1, 1] } }),
    ).toThrow(/does not match/);
  });

  it('restores far linework vertices at full precision', () => {
    const lines = new ArrayBuffer(2 * 7 + 16);
    const tail = new DataView(lines, 14);
    tail.setUint32(0, 1, true);
    [5.5, -6.25, -10740].forEach((v, k) => tail.setFloat32(4 + k * 4, v, true));
    const lw = { vertexCount: 2, farCount: 1, bounds: { min: [0, 0, 0], max: [1, 1, 1] } };
    const { positions } = decodeLinework(lines, lw as Parameters<typeof decodeLinework>[1]);
    expect(Array.from(positions)).toEqual([0, 0, 0, 5.5, -6.25, -10740]);
    expect(() =>
      decodeLinework(lines, { ...lw, farCount: 0 } as Parameters<typeof decodeLinework>[1]),
    ).toThrow(/does not match/);
    tail.setUint32(0, 9, true);
    expect(() => decodeLinework(lines, lw as Parameters<typeof decodeLinework>[1])).toThrow(
      /out of range/,
    );
  });

  it('keeps the horizontal field on narrower stages', () => {
    expect(perspectiveFov(50, 1.6, 2)).toBe(50);
    const fov = perspectiveFov(50, 1.6, 4 / 3);
    const hfov = (deg: number, aspect: number) =>
      Math.atan(Math.tan((deg * Math.PI) / 360) * aspect);
    expect(hfov(fov, 4 / 3)).toBeCloseTo(hfov(50, 1.6));
    expect(fov).toBeGreaterThan(50);
  });
});

function surfaceSample(): StagePackage {
  const pkg = pinnedSample();
  delete pkg.points;
  pkg.controls = { seam: false, colorModes: [], lineworkToggle: false, surfaceToggle: true };
  pkg.stills = [{ aspect: '16:10', width: 1600, height: 1000, base: 'a.webp' }];
  pkg.surface = {
    label: 'Surface',
    src: 'surface.bin',
    encoding: 'meshopt',
    byteLengths: [100, 50, 10],
    vertexCount: 3,
    faceCount: 1,
    boundaryCount: 3,
    bounds: { min: [-200, -10, 2], max: [50, 60, 180] },
    faces: { color: '#7d8f6e', opacity: 1, visible: true },
    boundary: { color: '#e84f8a', opacity: 1, visible: true },
    sun: { azimuth: 315, altitude: 45 },
  };
  return pkg;
}

describe('surface packages', () => {
  it('accepts a surface-only stage with no point cloud', () => {
    const pkg = parseStagePackage(JSON.parse(JSON.stringify(surfaceSample())));
    expect(pkg.points).toBeUndefined();
    expect(pkg.surface?.faceCount).toBe(1);
    expect(chunksForBudget(pkg, false)).toEqual([]);
  });

  it('needs points or a surface, and no point colors without points', () => {
    const empty = surfaceSample();
    delete empty.surface;
    expect(() => parseStagePackage(empty)).toThrow(/points or a surface/);
    const colors = surfaceSample();
    colors.controls!.colorModes = ['rgb', 'class'];
    expect(() => parseStagePackage(colors)).toThrow(/colorModes/);
  });

  it('validates the surface block and its toggle', () => {
    const toggle = pinnedSample();
    toggle.controls!.surfaceToggle = true;
    expect(() => parseStagePackage(toggle)).toThrow(/surface toggle needs a surface/);
    const enc = surfaceSample();
    (enc.surface as { encoding: string }).encoding = 'draco';
    expect(() => parseStagePackage(enc)).toThrow(/encoding/);
    const path = surfaceSample();
    path.surface!.src = '../surface.bin';
    expect(() => parseStagePackage(path)).toThrow(/relative/);
    const style = surfaceSample();
    style.surface!.faces.color = 'green';
    expect(() => parseStagePackage(style)).toThrow(/style/);
    const lengths = surfaceSample();
    (lengths.surface as { byteLengths: number[] }).byteLengths = [1, 2];
    expect(() => parseStagePackage(lengths)).toThrow(/byteLengths/);
  });

  it('splits and dequantizes surface sections', () => {
    const buf = new ArrayBuffer(10);
    const [a, b, c] = splitSurface(buf, { byteLengths: [4, 4, 2] });
    expect([a.byteOffset, b.byteOffset, c.byteOffset, c.length]).toEqual([0, 4, 8, 2]);
    expect(() => splitSurface(buf, { byteLengths: [4, 4, 4] })).toThrow(/does not match/);
    const quant = new Uint16Array([0, 0, 0, 0, 65535, 65535, 65535, 0]);
    const pos = dequantizeSurface(quant, {
      vertexCount: 2,
      bounds: { min: [-10, 0, 5], max: [10, 4, 6] },
    });
    expect(Array.from(pos)).toEqual([-10, 0, 5, 10, 4, 6]);
  });

  it('bounds the whole scene and keeps hex colors unconverted', () => {
    const both = surfaceSample();
    both.points = sample().points;
    expect(sceneBounds(both)).toEqual({ min: [-200, -50, 0], max: [100, 60, 180] });
    expect(hexChannels('#333333')).toEqual([0.2, 0.2, 0.2]);
    expect(hexChannels('#ff7f00')).toEqual([1, 127 / 255, 0]);
  });
});

describe('stage helpers', () => {
  it('selects chunk budgets without exceeding the package', () => {
    const pkg = sample();
    expect(chunksForBudget(pkg, true)).toHaveLength(1);
    expect(chunksForBudget(pkg, false)).toHaveLength(2);
    pkg.points!.budget.full = 99;
    expect(chunksForBudget(pkg, false)).toHaveLength(3);
  });

  it('contains the rectangle at wide and tall aspects', () => {
    const wide = containFrame([-90, -40, 90, 40], 3);
    expect(wide.halfH).toBe(40);
    expect(wide.halfW).toBe(120);
    const tall = containFrame([-90, -40, 90, 40], 4 / 3);
    expect(tall.halfW).toBe(90);
    expect(tall.halfH).toBeCloseTo(67.5);
  });

  it('picks the still nearest the stage aspect', () => {
    expect(stillForAspect(sample(), 1.6)?.aspect).toBe('16:10');
    expect(stillForAspect(sample(), 1.3)?.aspect).toBe('4:3');
  });

  it('splits a chunk into struct-of-arrays views and checks its size', () => {
    const n = 3;
    const buf = new ArrayBuffer(n * 10);
    new Uint16Array(buf, 0, n * 3).set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    new Uint8Array(buf, n * 6, n * 3).set([10, 11, 12, 13, 14, 15, 16, 17, 18]);
    new Uint8Array(buf, n * 9, n).set([2, 1, 2]);
    const d = decodePointChunk(buf, n);
    expect(Array.from(d.positions.slice(3, 6))).toEqual([4, 5, 6]);
    expect(Array.from(d.colors.slice(0, 3))).toEqual([10, 11, 12]);
    expect(Array.from(d.classes)).toEqual([2, 1, 2]);
    expect(() => decodePointChunk(buf, 4)).toThrow(/does not match/);
  });
});

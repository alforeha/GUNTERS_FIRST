import { describe, expect, it } from 'vitest';
import type { PresentationCamera } from '../core/presentation/camera';
import type { PdfSheetEntry, PointCloudEntry, SurfaceEntry } from '../state/store';
import { defaultDisplaySettings, useAppStore } from '../state/store';
import {
  capturePresentationView, matchPresentationSources, parsePresentationView,
  presentationInventory,
} from './presentationView';

const camera: PresentationCamera = {
  mode: 'orbit', positionWorld: [100, 200, 300], targetWorld: [95, 205, 10], framing: 50,
};

function stateWithHandles(surfaceHandle: string, cloudHandle: string, pdfHandle: string) {
  const base = useAppStore.getState();
  const surface = {
    handle: surfaceHandle, name: 'Terrain', sizeBytes: 500,
    points: 10, faces: 8, breaklines: 0, boundariesDefined: 0,
    holes: null, hasFaces: true, dirty: false,
    display: defaultDisplaySettings(true),
  } satisfies SurfaceEntry;
  const cloud = {
    handle: cloudHandle, name: 'Cloud', sizeBytes: 800,
    pointCount: 100, pointFormat: 3, lasVersion: '1.4',
    bounds: { minX: 0, minY: 0, minZ: 0, maxX: 10, maxY: 10, maxZ: 10 },
    pointDensityPerSqFt: 1, hasRgb: true, presentClasses: [2, 6],
    presentReturns: [1], multiReturn: false,
    visible: true, pointSize: 2, density: 75, displayMode: 'elevation',
    classFilter: { 2: true, 6: false }, returnsFilter: { first: true, last: true, intermediate: false },
    geotiffSource: null,
  } satisfies PointCloudEntry;
  const pdf = {
    handle: pdfHandle, fileId: `random-${pdfHandle}`, pageIndex: 0, label: 'Sheet',
    groupId: null, draped: true, widthPx150: 100, heightPx150: 100,
    visible: true, opacityPct: 55, whiteThreshold: 240,
    calibration: null, orientation: null, placement: null,
    relativeLayoutPx: { x: 0, y: 0 }, borderCrop: null, blockOuts: [], markups: [],
    northArrow: null, scaleBar: null, knownDistance: null,
    markupOpacity: 1, markupColor: '#d4380d', edgeVisible: false, edgeColor: '#d4380d',
    drapeTargetSurfaceId: surfaceHandle,
  } satisfies PdfSheetEntry;
  return {
    ...base,
    sceneMode: 'world3d' as const,
    surfaces: [surface], pointClouds: [cloud], pdfSheets: [pdf],
    dxfs: [], geotiffs: [], activeHandle: surfaceHandle,
    importNotes: {
      [surfaceHandle]: { fileName: 'terrain.xml' },
      [cloudHandle]: { fileName: 'points.las' },
      [pdfHandle]: { fileName: 'sheet.pdf' },
    } as typeof base.importNotes,
  };
}

describe('presentation view', () => {
  it('matches reimported sources despite new runtime handles and PDF file IDs', () => {
    const first = stateWithHandles('s1', 'p1', 'pdf-old');
    const view = parsePresentationView(JSON.stringify(capturePresentationView(first, camera, 'My view')));
    const reimported = stateWithHandles('s37', 'p9', 'pdf-new');
    const handles = matchPresentationSources(view, reimported);
    const sources = presentationInventory(first);
    expect(handles.get(sources.find((source) => source.kind === 'surface')!.id)).toBe('s37');
    expect(handles.get(sources.find((source) => source.kind === 'pointCloud')!.id)).toBe('p9');
    expect(handles.get(sources.find((source) => source.kind === 'pdf')!.id)).toBe('pdf-new');
    expect(view.pdfs[0]?.drapeTarget).toBe(sources.find((source) => source.kind === 'surface')?.id);
    expect(view.name).toBe('My view');
  });

  it('rejects a different source before applying a view', () => {
    const first = stateWithHandles('s1', 'p1', 'pdf-old');
    const view = capturePresentationView(first, camera);
    const different = stateWithHandles('s2', 'p2', 'pdf-new');
    different.pointClouds[0]!.sizeBytes = 801;
    expect(() => matchPresentationSources(view, different)).toThrow('same source files');
  });

  it('rejects invalid camera data', () => {
    const view = capturePresentationView(stateWithHandles('s1', 'p1', 'pdf-old'), camera);
    expect(() => parsePresentationView(JSON.stringify({ ...view, camera: { ...camera, framing: -1 } })))
      .toThrow('invalid camera');
  });

  it('rejects indistinguishable duplicate imports instead of relying on load order', () => {
    const state = stateWithHandles('s1', 'p1', 'pdf-old');
    state.surfaces.push({ ...state.surfaces[0]!, handle: 's2' });
    state.importNotes.s2 = state.importNotes.s1!;
    expect(() => capturePresentationView(state, camera)).toThrow('duplicate imports');
  });
});

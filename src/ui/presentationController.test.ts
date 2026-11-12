import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ViewerEngine } from '../viewer/ViewerEngine';
import {
  defaultDisplaySettings, useAppStore,
  type GeotiffEntry, type PdfSheetEntry, type PointCloudEntry, type SurfaceEntry,
} from '../state/store';
import { engineHolder } from './engineHolder';
import { restorePresentationView } from './presentationController';
import { capturePresentationView } from './presentationView';

const original = useAppStore.getState();

function scene(surfaceHandle: string, cloudHandle: string, showFaces: boolean): ReturnType<typeof useAppStore.getState> {
  const display = defaultDisplaySettings(true);
  display.faces.on = showFaces;
  const surface = {
    handle: surfaceHandle, name: 'Terrain', points: 10, faces: 8, breaklines: 0,
    boundariesDefined: 0, holes: null, hasFaces: true, sizeBytes: 123, dirty: false, display,
  } satisfies SurfaceEntry;
  const cloud: PointCloudEntry = {
    handle: cloudHandle, name: 'Cloud', sizeBytes: 456, pointCount: 10, pointFormat: 3,
    lasVersion: '1.4', bounds: { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 },
    pointDensityPerSqFt: 1, visible: true, pointSize: 3, density: 60,
    displayMode: 'elevation', hasRgb: true, presentClasses: [2, 6],
    classFilter: { 2: true, 6: false }, presentReturns: [1], multiReturn: false,
    returnsFilter: { first: true, last: true, intermediate: true }, geotiffSource: null,
  };
  return {
    ...original,
    surfaces: [surface], pointClouds: [cloud], dxfs: [], geotiffs: [], pdfSheets: [],
    activeHandle: surfaceHandle, sceneMode: 'world3d' as const, exaggeration: 2,
    importNotes: {
      [surfaceHandle]: { fileName: 'terrain.xml' },
      [cloudHandle]: { fileName: 'cloud.las' },
    } as typeof original.importNotes,
  };
}

afterEach(() => {
  useAppStore.setState(original, true);
  engineHolder.current = null;
});

describe('restore presentation view', () => {
  it('restores display settings to reimported handles and applies the saved camera last', () => {
    const saved = scene('s1', 'p1', false);
    const camera = { mode: 'orbit' as const, positionWorld: [11, 22, 33] as [number, number, number],
      targetWorld: [1, 2, 3] as [number, number, number], framing: 50 };
    const view = capturePresentationView(saved, camera);
    const reimported = scene('s9', 'p7', true);
    reimported.pointClouds[0]!.classFilter = { 2: true, 6: true };
    useAppStore.setState(reimported, true);
    const appliedCamera = vi.fn();
    engineHolder.current = {
      setVerticalExaggeration: vi.fn(), setSun: vi.fn(), setActiveSurface: vi.fn(),
      applyDisplay: vi.fn(), setPointCloudDisplay: vi.fn(), setPointCloudDensity: vi.fn(),
      setPointCloudDisplayMode: vi.fn(), setPointCloudFilter: vi.fn(),
      setPointCloudGeotiffSource: vi.fn(), applyPresentationCamera: appliedCamera,
    } as unknown as ViewerEngine;

    restorePresentationView(view);

    const state = useAppStore.getState();
    expect(state.surfaces[0]?.display.faces.on).toBe(false);
    expect(state.pointClouds[0]?.classFilter[6]).toBe(false);
    expect(state.activeHandle).toBe('s9');
    expect(appliedCamera).toHaveBeenCalledWith(camera);
  });

  it('does not change state when a required source is missing', () => {
    const view = capturePresentationView(scene('s1', 'p1', true), {
      mode: 'top', positionWorld: [1, 2, 3], targetWorld: [1, 2, 0], framing: 100,
    });
    const reimported = scene('s2', 'p2', false);
    reimported.pointClouds = [];
    useAppStore.setState(reimported, true);
    engineHolder.current = {} as ViewerEngine;

    expect(() => restorePresentationView(view)).toThrow('same source files');
    expect(useAppStore.getState().surfaces[0]?.display.faces.on).toBe(false);
    expect(useAppStore.getState().exaggeration).toBe(2);
  });

  it('restores PDF and image overlays with new handles', () => {
    const withOverlays = (surfaceHandle: string, cloudHandle: string, imageHandle: string, pdfHandle: string) => {
      const state = scene(surfaceHandle, cloudHandle, true);
      const image: GeotiffEntry = {
        handle: imageHandle, name: 'Ortho', sizeBytes: 400, width: 100, height: 80,
        samplesPerPixel: 3, crsText: null, pixelScale: null, worldBounds: null,
        drapeTarget: surfaceHandle, visible: true, opacity: 0.4,
      };
      const sheet: PdfSheetEntry = {
        handle: pdfHandle, fileId: `random-${pdfHandle}`, pageIndex: 0, label: 'Sheet',
        visible: true, groupId: null, calibration: null, orientation: null, placement: null,
        borderCrop: null, blockOuts: [], markups: [], northArrow: null,
        scaleBar: null, knownDistance: null, markupOpacity: 1, markupColor: '#d4380d',
        edgeVisible: false, edgeColor: '#d4380d', opacityPct: 35, whiteThreshold: 240,
        draped: true, drapeTargetSurfaceId: surfaceHandle, widthPx150: 100, heightPx150: 80,
        relativeLayoutPx: { x: 0, y: 0 },
      };
      state.geotiffs = [image];
      state.pdfSheets = [sheet];
      state.pointClouds[0]!.geotiffSource = imageHandle;
      state.importNotes[imageHandle] = { fileName: 'ortho.tif' } as typeof original.importNotes[string];
      state.importNotes[pdfHandle] = { fileName: 'sheet.pdf' } as typeof original.importNotes[string];
      return state;
    };
    const saved = withOverlays('s1', 'p1', 'g1', 'pdf1');
    const view = capturePresentationView(saved, {
      mode: 'orbit', positionWorld: [10, 20, 30], targetWorld: [0, 0, 0], framing: 50,
    });
    const reimported = withOverlays('s2', 'p2', 'g2', 'pdf2');
    reimported.geotiffs[0]!.opacity = 1;
    reimported.pdfSheets[0]!.opacityPct = 100;
    useAppStore.setState(reimported, true);
    const camera = vi.fn();
    engineHolder.current = {
      setVerticalExaggeration: vi.fn(), setSun: vi.fn(), setActiveSurface: vi.fn(),
      applyDisplay: vi.fn(), setGeotiffTarget: vi.fn(), setGeotiffDisplay: vi.fn(),
      updatePdfSheet: vi.fn(), setPdfDrapeTarget: vi.fn(), setPdfDisplay: vi.fn(),
      setPdfRenderOrder: vi.fn(), setPointCloudDisplay: vi.fn(),
      setPointCloudDensity: vi.fn(), setPointCloudDisplayMode: vi.fn(),
      setPointCloudFilter: vi.fn(), setPointCloudGeotiffSource: vi.fn(),
      applyPresentationCamera: camera,
    } as unknown as ViewerEngine;

    restorePresentationView(view);

    expect(useAppStore.getState().geotiffs[0]).toMatchObject({ opacity: 0.4, drapeTarget: 's2' });
    expect(useAppStore.getState().pdfSheets[0]).toMatchObject({ opacityPct: 35, drapeTargetSurfaceId: 's2' });
    expect(useAppStore.getState().pointClouds[0]?.geotiffSource).toBe('g2');
    expect(camera).toHaveBeenCalledOnce();
  });
});

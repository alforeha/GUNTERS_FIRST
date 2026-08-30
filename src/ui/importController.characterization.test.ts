// Stage 2 Phase 2 workstream 2A - characterization tests for the importController seams
// Phase 2 is about to touch: drape defaults, the surface export path, edit-mode targeting
// and the store-to-ViewerEngine lifecycle for every dataset kind.
//
// importController is READ ONLY for this workstream. Nothing here changes it; the engine is
// faked through engineHolder, which is the same non-reactive seam the real UI uses.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  DxfDataset,
  GeotiffDataset,
  PdfDocumentDataset,
  SurfaceModel,
} from '../core';
import type { ViewerEngine } from '../viewer';
import {
  defaultDisplaySettings,
  useAppStore,
  type DxfEntry,
  type GeotiffEntry,
  type PdfSheetEntry,
  type PointCloudEntry,
  type SurfaceEntry,
} from '../state/store';
import { engineHolder } from './engineHolder';
import {
  beginSurfaceExport,
  cancelSurfaceExport,
  confirmDxfImport,
  confirmGeotiffImport,
  confirmPdfImport,
  confirmSurfaceExport,
  enterEditMode,
  exitEditMode,
  removeDxf,
  removeGeotiff,
  removePdfSheet,
  removePointCloud,
  removeSurface,
  setActiveSurface,
  setDxfVisible,
  setGeotiffVisible,
  setPdfVisible,
  setPointCloudVisible,
  setSurfaceVisible,
  triggerSingleEditTool,
} from './importController';

// ---------------------------------------------------------------------------
// fixtures
// ---------------------------------------------------------------------------

function emptyReport() {
  return {
    counts: {} as Record<string, number>,
    triangulationPreserved: true,
    warnings: [] as string[],
    infos: [] as string[],
    unknownElements: {} as Record<string, number>,
  };
}

function surfaceModel(id: string, fileName: string): SurfaceModel {
  return {
    id,
    name: `Surface ${id}`,
    meta: { fileName, format: 'landxml', units: { linear: 'usSurveyFoot', raw: 'usSurveyFoot' } },
    positions: new Float64Array([0, 0, 10, 10, 0, 11, 0, 10, 12]),
    precisionHint: 2,
    sourcePointIds: new Uint32Array([1, 2, 3]),
    indices: new Uint32Array([0, 1, 2]),
    faceVisibility: null,
    edges: null,
    breaklines: [],
    boundaries: [],
    report: emptyReport(),
    provenance: 'source-explicit',
    dirty: false,
  };
}

function surfaceEntry(handle: string): SurfaceEntry {
  return {
    handle,
    name: `Surface ${handle}`,
    points: 3,
    faces: 1,
    breaklines: 0,
    boundariesDefined: 0,
    holes: 0,
    hasFaces: true,
    sizeBytes: null,
    dirty: false,
    display: defaultDisplaySettings(true),
  };
}

function dxfEntry(handle: string, drapeTarget: string | null): DxfEntry {
  return {
    handle,
    name: `${handle}.dxf`,
    sizeBytes: null,
    entityCount: 1,
    pointCount: 0,
    skippedSummary: '',
    drapeTarget,
    zMode: drapeTarget ? 'drape' : 'native',
    offSurfaceCount: 0,
    visible: true,
    layers: [
      {
        name: 'L1',
        on: true,
        color: '#ff0000',
        opacity: 1,
        linetype: 'CONTINUOUS',
        lineweight: -3,
        entityCount: 1,
        elevatedCount: 0,
      },
    ],
  };
}

function geotiffEntry(handle: string, drapeTarget: string | null): GeotiffEntry {
  return {
    handle,
    name: `${handle}.tif`,
    sizeBytes: null,
    width: 10,
    height: 10,
    samplesPerPixel: 3,
    crsText: null,
    pixelScale: null,
    worldBounds: null,
    drapeTarget,
    visible: true,
    opacity: 0.75,
  };
}

function pdfSheetEntry(handle: string, drapeTargetSurfaceId: string | null): PdfSheetEntry {
  return {
    handle,
    fileId: 'file-1',
    pageIndex: 0,
    label: handle,
    visible: true,
    groupId: null,
    calibration: null,
    orientation: null,
    placement: null,
    borderCrop: null,
    blockOuts: [],
    markups: [],
    northArrow: null,
    scaleBar: null,
    knownDistance: null,
    markupOpacity: 1,
    markupColor: '#d4380d',
    edgeVisible: false,
    edgeColor: '#d4380d',
    opacityPct: 80,
    whiteThreshold: 240,
    draped: drapeTargetSurfaceId !== null,
    drapeTargetSurfaceId,
    widthPx150: 100,
    heightPx150: 200,
    relativeLayoutPx: { x: 0, y: 0 },
  };
}

function pointCloudEntry(handle: string): PointCloudEntry {
  return {
    handle,
    name: `${handle}.las`,
    sizeBytes: null,
    pointCount: 10,
    pointFormat: 3,
    lasVersion: '1.2',
    bounds: { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 },
    pointDensityPerSqFt: null,
    visible: true,
    pointSize: 4,
    density: 100,
    displayMode: 'elevation',
    hasRgb: false,
    presentClasses: [],
    classFilter: {},
    presentReturns: [1],
    multiReturn: false,
    returnsFilter: { first: true, last: true, intermediate: true },
    geotiffSource: null,
  };
}

function dxfDataset(hasZ: boolean): DxfDataset {
  return {
    id: 'dxf-1',
    name: 'plan.dxf',
    meta: { fileName: 'plan.dxf', format: 'dxf', units: { linear: 'usSurveyFoot', raw: 'ft' } },
    layers: [{ name: 'L1', colorRGB: 0xff0000, linetype: 'CONTINUOUS', lineweight: -3, hidden: false }],
    entities: [
      {
        layer: 'L1',
        colorRGB: 0xff0000,
        kind: 'polyline',
        pts: new Float64Array([0, 0, hasZ ? 5 : 0, 1, 1, hasZ ? 5 : 0]),
        closed: false,
        hasZ,
      },
    ],
    points: [],
    report: emptyReport(),
  };
}

function geotiffDataset(): GeotiffDataset {
  return {
    id: 'gt-1',
    name: 'ortho.tif',
    meta: { fileName: 'ortho.tif', format: 'geotiff', units: { linear: 'usSurveyFoot', raw: 'ft' } },
    width: 10,
    height: 10,
    samplesPerPixel: 3,
    bitsPerSample: [8, 8, 8],
    tileWidth: 10,
    tileHeight: 10,
    isTiled: false,
    crsText: null,
    geoTransform: null,
    worldBounds: null,
    report: emptyReport(),
  };
}

function pdfDataset(pageCount: number): PdfDocumentDataset {
  return {
    id: 'pdf-1',
    name: 'sheets.pdf',
    meta: { fileName: 'sheets.pdf', format: 'pdf', units: { linear: 'unknown', raw: '' } },
    pageCount,
    pages: Array.from({ length: pageCount }, (_, i) => ({
      pageIndex: i,
      widthPt: 612,
      heightPt: 792,
      widthPx150: 1275,
      heightPx150: 1650,
      rotation: 0,
    })),
    title: null,
    creator: null,
    producer: null,
    creationDate: null,
    modificationDate: null,
    report: emptyReport(),
  };
}

// ---------------------------------------------------------------------------
// fake engine (engineHolder is the seam the real UI uses)
// ---------------------------------------------------------------------------

function createFakeEngine() {
  return {
    addSurface: vi.fn(() => 'eng-s'),
    removeSurface: vi.fn(),
    setActiveSurface: vi.fn(),
    setEditMode: vi.fn(),
    setEditTool: vi.fn(),
    clearEditSelection: vi.fn(),
    applyDisplay: vi.fn(),
    derivedBoundaryInfo: vi.fn(() => ({ holeCount: 0 })),
    getSurfaceModel: vi.fn((_handle: string): SurfaceModel | null => null),
    addDxf: vi.fn(() => 'eng-dxf'),
    removeDxf: vi.fn(),
    drapeDxf: vi.fn(() => ({ offSurfaceVertices: 0, totalVertices: 2, perLayerMisses: {} })),
    applyDxfDisplay: vi.fn(),
    addGeotiff: vi.fn(() => 'eng-gt'),
    removeGeotiff: vi.fn(),
    setGeotiffDisplay: vi.fn(),
    setGeotiffTarget: vi.fn(),
    addPdf: vi.fn(() => 'eng-pdf'),
    removePdf: vi.fn(),
    setPdfDisplay: vi.fn(),
    setPdfRenderOrder: vi.fn(),
    setPdfDrapeTarget: vi.fn(),
    updatePdfSheet: vi.fn(),
    addPointCloud: vi.fn(() => 'eng-pc'),
    removePointCloud: vi.fn(),
    setPointCloudDisplay: vi.fn(),
    setPointCloudGeotiffSource: vi.fn(),
  };
}

type FakeEngine = ReturnType<typeof createFakeEngine>;

let engine: FakeEngine;

function installEngine(next: FakeEngine | null): void {
  engineHolder.current = next as unknown as ViewerEngine | null;
}

function resetStore(): void {
  useAppStore.setState({
    surfaces: [],
    activeHandle: null,
    dxfs: [],
    geotiffs: [],
    geotiffGroups: [],
    pdfSheets: [],
    pdfGroups: [],
    pointClouds: [],
    importNotes: {},
    notesHandle: null,
    importJob: null,
    exportJob: null,
    editSurfaceHandle: null,
    editSelection: null,
    editUndoStack: [],
    editModifiedVertexIds: [],
    editMessage: null,
    editDragging: false,
    editTool: 'editPoint',
    showCanvasToolbar: false,
    editPanelSnapshot: null,
    leftOpen: false,
    rightOpen: false,
    leftTab: 'surface',
    dxfDensify: 5,
    dxfMasterOn: true,
    lastDxfZMode: null,
    sceneMode: 'world3d',
    activePdfSceneKind: null,
    activeSceneObjectHandle: null,
  });
}

beforeEach(() => {
  resetStore();
  engine = createFakeEngine();
  installEngine(engine);
});

// ---------------------------------------------------------------------------
// Subject f: drape target defaults
// ---------------------------------------------------------------------------
describe('characterization: drape target defaults', () => {
  it('DXF confirm falls back to activeHandle when the job carries no explicit target', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    useAppStore.getState().setImportJob({
      fileName: 'plan.dxf',
      phase: 'findings',
      format: 'dxf',
      dxf: dxfDataset(false),
      dxfTarget: null,
      dxfZMode: 'drape',
    });

    confirmDxfImport();

    expect(engine.drapeDxf).toHaveBeenCalledWith('eng-dxf', 's1', 5);
    const entry = useAppStore.getState().dxfs[0];
    expect(entry?.drapeTarget).toBe('s1');
    expect(entry?.zMode).toBe('drape');
  });

  it('DXF confirm honours an explicit target over the active surface', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's1',
    });
    useAppStore.getState().setImportJob({
      fileName: 'plan.dxf',
      phase: 'findings',
      format: 'dxf',
      dxf: dxfDataset(false),
      dxfTarget: 's2',
      dxfZMode: 'drape',
    });

    confirmDxfImport();

    expect(engine.drapeDxf).toHaveBeenCalledWith('eng-dxf', 's2', 5);
    expect(useAppStore.getState().dxfs[0]?.drapeTarget).toBe('s2');
  });

  it('DXF confirm in native Z mode drapes against no surface at all', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    useAppStore.getState().setImportJob({
      fileName: 'plan.dxf',
      phase: 'findings',
      format: 'dxf',
      dxf: dxfDataset(true),
      dxfTarget: 's1',
      dxfZMode: 'native',
    });

    confirmDxfImport();

    expect(engine.drapeDxf).toHaveBeenCalledWith('eng-dxf', null, 5);
    expect(useAppStore.getState().dxfs[0]?.drapeTarget).toBeNull();
    expect(useAppStore.getState().dxfs[0]?.zMode).toBe('native');
    expect(useAppStore.getState().lastDxfZMode).toBe('native');
  });

  it('DXF confirm defaults to drape and leaves the left panel on the DXF tab', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    useAppStore.getState().setImportJob({
      fileName: 'plan.dxf',
      phase: 'findings',
      format: 'dxf',
      dxf: dxfDataset(false),
      dxfTarget: 's1',
    });

    confirmDxfImport();

    expect(useAppStore.getState().dxfs[0]?.zMode).toBe('drape');
    expect(useAppStore.getState().leftTab).toBe('dxf');
    expect(useAppStore.getState().leftOpen).toBe(true);
  });

  it('GeoTIFF confirm falls back to activeHandle and passes it to the engine', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    useAppStore.getState().setImportJob({
      fileName: 'ortho.tif',
      phase: 'findings',
      format: 'geotiff',
      sourceFile: {} as unknown as File,
      geotiff: geotiffDataset(),
    });

    confirmGeotiffImport();

    expect(engine.addGeotiff).toHaveBeenCalledWith(expect.anything(), expect.anything(), 's1');
    expect(useAppStore.getState().geotiffs[0]?.drapeTarget).toBe('s1');
  });

  it('GeoTIFF confirm lands with no drape target when no surface is active', () => {
    useAppStore.getState().setImportJob({
      fileName: 'ortho.tif',
      phase: 'findings',
      format: 'geotiff',
      sourceFile: {} as unknown as File,
      geotiff: geotiffDataset(),
    });

    confirmGeotiffImport();

    expect(engine.addGeotiff).toHaveBeenCalledWith(expect.anything(), expect.anything(), null);
    expect(useAppStore.getState().geotiffs[0]?.drapeTarget).toBeNull();
  });

  it('PDF confirm never drapes on import, even with an active surface', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    useAppStore.getState().setImportJob({
      fileName: 'sheets.pdf',
      phase: 'findings',
      format: 'pdf',
      sourceFile: {} as unknown as File,
      pdf: pdfDataset(2),
      pdfLoadMode: 'individual',
    });

    confirmPdfImport();

    const sheets = useAppStore.getState().pdfSheets;
    expect(sheets).toHaveLength(2);
    for (const sheet of sheets) {
      expect(sheet.draped).toBe(false);
      expect(sheet.drapeTargetSurfaceId).toBeNull();
    }
    expect(engine.setPdfDrapeTarget).not.toHaveBeenCalled();
    expect(engine.addPdf).toHaveBeenCalledTimes(2);
    expect(engine.setPdfRenderOrder).toHaveBeenCalledTimes(2);
  });

  it('PDF confirm in group mode builds one group and stacks the sheets vertically', () => {
    useAppStore.getState().setImportJob({
      fileName: 'sheets.pdf',
      phase: 'findings',
      format: 'pdf',
      sourceFile: {} as unknown as File,
      pdf: pdfDataset(2),
      pdfLoadMode: 'group',
    });

    confirmPdfImport();

    const groups = useAppStore.getState().pdfGroups;
    expect(groups).toHaveLength(1);
    expect(groups[0]?.sheetIds).toHaveLength(2);
    const sheets = useAppStore.getState().pdfSheets;
    expect(sheets[0]?.relativeLayoutPx).toEqual({ x: 0, y: 0 });
    expect(sheets[1]?.relativeLayoutPx.y).toBe(-1650);
  });
});

// ---------------------------------------------------------------------------
// Subject e: surface export path
// ---------------------------------------------------------------------------
describe('characterization: surface export path', () => {
  it('beginSurfaceExport takes an explicit handle and reads the model from the engine', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's1',
    });
    engine.getSurfaceModel.mockImplementation((handle: string) =>
      handle === 's2' ? surfaceModel('s2', 'sample.xml') : null,
    );

    beginSurfaceExport('s2');

    const job = useAppStore.getState().exportJob;
    expect(job?.surfaceHandle).toBe('s2');
    expect(job?.surfaceName).toBe('Surface s2');
    expect(job?.fileName).toBe('sample_edited.xml');
    expect(job?.triangulationPreserved).toBe(true);
    expect(job?.modifiedVertexCount).toBe(0);
  });

  it('beginSurfaceExport is a no-op when the engine has no model for the handle', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    engine.getSurfaceModel.mockReturnValue(null);

    beginSurfaceExport('s1');

    expect(useAppStore.getState().exportJob).toBeNull();
  });

  it('beginSurfaceExport is a no-op when the store has no entry for the handle', () => {
    engine.getSurfaceModel.mockReturnValue(surfaceModel('s1', 'sample.xml'));

    beginSurfaceExport('s1');

    expect(useAppStore.getState().exportJob).toBeNull();
  });

  it('reports the modified vertex count from the shared undo stack for that surface only', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's1',
      editUndoStack: [
        { type: 'moveVertex', surfaceId: 's1', vertexId: 1, oldXYZ: [0, 0, 0], newXYZ: [0, 0, 1] },
        { type: 'moveVertex', surfaceId: 's1', vertexId: 2, oldXYZ: [0, 0, 0], newXYZ: [0, 0, 1] },
        { type: 'moveVertex', surfaceId: 's2', vertexId: 9, oldXYZ: [0, 0, 0], newXYZ: [0, 0, 1] },
      ],
    });
    engine.getSurfaceModel.mockReturnValue(surfaceModel('s1', 'sample.xml'));

    beginSurfaceExport('s1');

    expect(useAppStore.getState().exportJob?.modifiedVertexCount).toBe(2);
  });

  it('reports null when the entry is dirty but no undo commands touch it', () => {
    useAppStore.setState({
      surfaces: [{ ...surfaceEntry('s1'), dirty: true }],
      activeHandle: 's1',
    });
    engine.getSurfaceModel.mockReturnValue(surfaceModel('s1', 'sample.xml'));

    beginSurfaceExport('s1');

    expect(useAppStore.getState().exportJob?.modifiedVertexCount).toBeNull();
  });

  it('cancelSurfaceExport clears the job without touching the engine', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    engine.getSurfaceModel.mockReturnValue(surfaceModel('s1', 'sample.xml'));
    beginSurfaceExport('s1');

    cancelSurfaceExport();

    expect(useAppStore.getState().exportJob).toBeNull();
    expect(engine.removeSurface).not.toHaveBeenCalled();
  });

  it('confirmSurfaceExport with no job is a no-op', () => {
    confirmSurfaceExport();
    expect(useAppStore.getState().exportJob).toBeNull();
  });

  it('confirmSurfaceExport clears the job when the engine lost the model', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
    engine.getSurfaceModel.mockReturnValue(surfaceModel('s1', 'sample.xml'));
    beginSurfaceExport('s1');
    engine.getSurfaceModel.mockReturnValue(null);

    confirmSurfaceExport();

    expect(useAppStore.getState().exportJob).toBeNull();
  });

  it('confirmSurfaceExport writes LandXML through a download anchor named by the job', () => {
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    const appendChild = vi.fn();
    vi.stubGlobal('document', {
      createElement: vi.fn(() => anchor),
      body: { appendChild },
    });
    const urlShim = globalThis.URL as unknown as {
      createObjectURL?: (blob: Blob) => string;
      revokeObjectURL?: (url: string) => void;
    };
    const priorCreate = urlShim.createObjectURL;
    const priorRevoke = urlShim.revokeObjectURL;
    urlShim.createObjectURL = () => 'blob:characterization';
    urlShim.revokeObjectURL = () => undefined;

    try {
      useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });
      engine.getSurfaceModel.mockReturnValue(surfaceModel('s1', 'sample.xml'));
      beginSurfaceExport('s1');

      confirmSurfaceExport();

      expect(anchor.download).toBe('sample_edited.xml');
      expect(anchor.href).toBe('blob:characterization');
      expect(anchor.click).toHaveBeenCalledTimes(1);
      expect(appendChild).toHaveBeenCalledTimes(1);
      expect(useAppStore.getState().exportJob).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      urlShim.createObjectURL = priorCreate;
      urlShim.revokeObjectURL = priorRevoke;
    }
  });
});

// ---------------------------------------------------------------------------
// Subject c: edit-mode targeting through the controller
// ---------------------------------------------------------------------------
describe('characterization: edit-mode targeting through the controller', () => {
  it('enterEditMode snapshots the panels, closes them and retargets the engine', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's1',
      leftOpen: true,
      rightOpen: true,
    });

    enterEditMode('s2');

    const state = useAppStore.getState();
    expect(state.editSurfaceHandle).toBe('s2');
    expect(state.activeHandle).toBe('s2');
    expect(state.showCanvasToolbar).toBe(true);
    expect(state.editPanelSnapshot).toEqual({ leftOpen: true, rightOpen: true });
    expect(state.leftOpen).toBe(false);
    expect(state.rightOpen).toBe(false);
    expect(engine.setEditMode).toHaveBeenCalledWith('s2');
    expect(engine.setActiveSurface).toHaveBeenCalledWith('s2');
    expect(engine.applyDisplay).toHaveBeenCalledTimes(2);
  });

  it('exitEditMode restores the panel snapshot and leaves activeHandle on the edited surface', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's1',
      leftOpen: true,
      rightOpen: false,
    });
    enterEditMode('s2');

    exitEditMode();

    const state = useAppStore.getState();
    expect(state.editSurfaceHandle).toBeNull();
    expect(state.activeHandle).toBe('s2');
    expect(state.leftOpen).toBe(true);
    expect(state.rightOpen).toBe(false);
    expect(engine.setEditMode).toHaveBeenLastCalledWith(null);
  });

  it('triggerSingleEditTool falls back to activeHandle and enters edit mode on it', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });

    triggerSingleEditTool('swapEdge');

    const state = useAppStore.getState();
    expect(state.editSurfaceHandle).toBe('s1');
    expect(state.editTool).toBe('swapEdge');
    expect(state.showCanvasToolbar).toBe(false);
    expect(engine.setEditMode).toHaveBeenCalledWith('s1');
  });

  it('triggerSingleEditTool is a no-op when nothing is active and nothing is being edited', () => {
    triggerSingleEditTool('swapEdge');

    expect(useAppStore.getState().editSurfaceHandle).toBeNull();
    expect(engine.setEditMode).not.toHaveBeenCalled();
  });

  it('setActiveSurface pushes the new active handle to the engine and re-resolves every surface', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's1',
    });

    setActiveSurface('s2');

    expect(useAppStore.getState().activeHandle).toBe('s2');
    expect(engine.setActiveSurface).toHaveBeenCalledWith('s2');
    expect(engine.applyDisplay).toHaveBeenCalledTimes(2);
  });
});

// ---------------------------------------------------------------------------
// Subject g: store to ViewerEngine lifecycle
// ---------------------------------------------------------------------------
describe('characterization: store to ViewerEngine lifecycle', () => {
  it('removeSurface removes from the engine and hands it the promoted active handle', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's2',
    });

    removeSurface('s2');

    expect(engine.removeSurface).toHaveBeenCalledWith('s2');
    expect(engine.setActiveSurface).toHaveBeenLastCalledWith('s1');
    expect(useAppStore.getState().activeHandle).toBe('s1');
    expect(engine.applyDisplay).toHaveBeenCalledTimes(1);
  });

  it('removeSurface hands the engine a null active handle when nothing is left', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1')], activeHandle: 's1' });

    removeSurface('s1');

    expect(engine.setActiveSurface).toHaveBeenLastCalledWith(null);
    expect(engine.applyDisplay).not.toHaveBeenCalled();
  });

  it('removeSurface exits engine edit mode first when the removed surface was being edited', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
      activeHandle: 's2',
      editSurfaceHandle: 's2',
    });

    removeSurface('s2');

    expect(engine.setEditMode).toHaveBeenCalledWith(null);
    expect(useAppStore.getState().editSurfaceHandle).toBeNull();
  });

  it('removeSurface releases every dependent drape target', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1')],
      activeHandle: 's1',
      dxfs: [dxfEntry('d1', 's1')],
      geotiffs: [geotiffEntry('g1', 's1'), geotiffEntry('g2', 's1')],
      geotiffGroups: [
        {
          id: 'grp-1',
          name: 'Mosaic',
          handles: ['g1', 'g2'],
          visible: true,
          opacity: 1,
          drapeTarget: 's1',
        },
      ],
      pdfSheets: [pdfSheetEntry('p1', 's1')],
    });

    removeSurface('s1');

    const state = useAppStore.getState();
    expect(state.dxfs[0]?.drapeTarget).toBeNull();
    expect(state.dxfs[0]?.zMode).toBe('native');
    expect(state.geotiffs.every((g) => g.drapeTarget === null)).toBe(true);
    expect(state.geotiffGroups[0]?.drapeTarget).toBeNull();
    expect(state.pdfSheets[0]?.drapeTargetSurfaceId).toBeNull();
    expect(state.pdfSheets[0]?.draped).toBe(false);
    expect(engine.drapeDxf).toHaveBeenCalledWith('d1', null, 5);
    expect(engine.setGeotiffTarget).toHaveBeenCalledWith('g1', null);
    expect(engine.setPdfDrapeTarget).toHaveBeenCalledWith('p1', null);
  });

  it('removeSurface without an engine still drops the store entry but skips all cleanup', () => {
    installEngine(null);
    useAppStore.setState({
      surfaces: [surfaceEntry('s1')],
      activeHandle: 's1',
      dxfs: [dxfEntry('d1', 's1')],
    });

    removeSurface('s1');

    expect(useAppStore.getState().surfaces).toHaveLength(0);
    expect(useAppStore.getState().dxfs[0]?.drapeTarget).toBe('s1');
  });

  it('removes each non-surface dataset kind from store and engine with no other side effects', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1')],
      activeHandle: 's1',
      dxfs: [dxfEntry('d1', null)],
      geotiffs: [geotiffEntry('g1', null)],
      pdfSheets: [pdfSheetEntry('p1', null)],
      pointClouds: [pointCloudEntry('c1')],
    });

    removeDxf('d1');
    removeGeotiff('g1');
    removePdfSheet('p1');
    removePointCloud('c1');

    const state = useAppStore.getState();
    expect(state.dxfs).toHaveLength(0);
    expect(state.geotiffs).toHaveLength(0);
    expect(state.pdfSheets).toHaveLength(0);
    expect(state.pointClouds).toHaveLength(0);
    expect(engine.removeDxf).toHaveBeenCalledWith('d1');
    expect(engine.removeGeotiff).toHaveBeenCalledWith('g1');
    expect(engine.removePdf).toHaveBeenCalledWith('p1');
    expect(engine.removePointCloud).toHaveBeenCalledWith('c1');
    // No selection or active-handle bookkeeping runs for these kinds today.
    expect(engine.setActiveSurface).not.toHaveBeenCalled();
    expect(state.activeHandle).toBe('s1');
  });

  it('pushes visibility per dataset kind through its own engine call', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1')],
      activeHandle: 's1',
      dxfs: [dxfEntry('d1', null)],
      geotiffs: [geotiffEntry('g1', null)],
      pdfSheets: [pdfSheetEntry('p1', null)],
      pointClouds: [pointCloudEntry('c1')],
    });

    setSurfaceVisible('s1', false);
    setDxfVisible('d1', false);
    setGeotiffVisible('g1', false);
    setPdfVisible('p1', false);
    setPointCloudVisible('c1', false);

    expect(engine.applyDisplay).toHaveBeenCalledTimes(1);
    expect(engine.applyDisplay.mock.calls[0]?.[0]).toBe('s1');
    expect(engine.applyDxfDisplay).toHaveBeenCalledTimes(1);
    expect(engine.applyDxfDisplay.mock.calls[0]?.[1]).toBe(false);
    expect(engine.setGeotiffDisplay).toHaveBeenCalledWith('g1', false, 0.75);
    expect(engine.setPdfDisplay).toHaveBeenCalledWith('p1', false, 80);
    expect(engine.setPointCloudDisplay).toHaveBeenCalledWith('c1', false, 4);

    const state = useAppStore.getState();
    expect(state.surfaces[0]?.display.visible).toBe(false);
    expect(state.dxfs[0]?.visible).toBe(false);
    expect(state.geotiffs[0]?.visible).toBe(false);
    expect(state.pdfSheets[0]?.visible).toBe(false);
    expect(state.pointClouds[0]?.visible).toBe(false);
  });

  it('gates DXF visibility behind the scene-level DXF master switch', () => {
    useAppStore.setState({
      dxfs: [dxfEntry('d1', null)],
      dxfMasterOn: false,
    });

    setDxfVisible('d1', true);

    expect(engine.applyDxfDisplay.mock.calls[0]?.[1]).toBe(false);
    expect(useAppStore.getState().dxfs[0]?.visible).toBe(true);
  });
});

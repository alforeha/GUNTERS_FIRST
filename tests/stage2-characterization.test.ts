import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  DxfDataset,
  GeotiffDataset,
  PdfDocumentDataset,
  PointCloudDataset,
  SourceMeta,
  SurfaceModel,
} from '../src/core/contract';
import { defaultDisplaySettings, useAppStore, type DxfEntry, type GeotiffEntry, type PdfSheetEntry, type PointCloudEntry, type SurfaceEntry } from '../src/state/store';
import { engineHolder } from '../src/ui/engineHolder';
import {
  addSurfaceToScene,
  beginSurfaceExport,
  confirmDxfImport,
  confirmGeotiffImport,
  confirmPdfImport,
  confirmPointCloudImport,
  enterEditMode,
  removeDxf,
  removeGeotiff,
  removePdfSheet,
  removePointCloud,
  removeSurface,
  setActiveSurface,
  setGeotiffOpacity,
  setGeotiffTarget,
  setGeotiffVisible,
  setPdfDrapeTarget,
  setPdfOpacity,
  setPdfVisible,
  setPointCloudDensity,
  setPointCloudPointSize,
  setPointCloudVisible,
  setSurfaceVisible,
  triggerSingleEditTool,
} from '../src/ui/importController';

function meta(fileName: string, format: SourceMeta['format']): SourceMeta {
  return { fileName, format, units: { linear: 'foot', raw: 'ft' } };
}

function report() {
  return {
    counts: {},
    triangulationPreserved: true,
    warnings: [],
    infos: [],
    unknownElements: {},
  };
}

function surfaceModel(name: string, fileName = `${name}.xml`): SurfaceModel {
  return {
    id: name,
    name,
    meta: meta(fileName, 'landxml'),
    positions: new Float64Array([0, 0, 0, 10, 0, 1, 0, 10, 2]),
    precisionHint: 2,
    sourcePointIds: new Uint32Array([1, 2, 3]),
    indices: new Uint32Array([0, 1, 2]),
    faceVisibility: null,
    edges: null,
    breaklines: [{ pts: new Float64Array([0, 0, 0, 10, 0, 1]), sourceSpelling: 'spec-breaklines' }],
    boundaries: [{ pts: new Float64Array([0, 0, 10, 0, 0, 10, 0, 0]), kind: 'outer' }],
    contours: [{ pts: new Float64Array([1, 1, 0, 2, 2, 0]) }],
    report: { ...report(), counts: { points: 3, faces: 1 } },
    provenance: 'source-explicit',
    dirty: false,
  };
}

function surfaceEntry(handle: string): SurfaceEntry {
  return {
    handle,
    name: handle,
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

function dxfDataset(): DxfDataset {
  return {
    id: 'dxf-1',
    name: 'linework.dxf',
    meta: meta('linework.dxf', 'dxf'),
    layers: [{ name: 'C-ROAD', colorRGB: 0x112233, linetype: 'CONTINUOUS', lineweight: -3, hidden: false }],
    entities: [{ layer: 'C-ROAD', colorRGB: 0x112233, kind: 'polyline', pts: new Float64Array([0, 0, 0, 1, 1, 1]), closed: false, hasZ: true }],
    points: [],
    report: report(),
  };
}

function geotiffDataset(): GeotiffDataset {
  return {
    id: 'geo-1',
    name: 'ortho.tif',
    meta: meta('ortho.tif', 'geotiff'),
    width: 10,
    height: 20,
    samplesPerPixel: 3,
    bitsPerSample: [8, 8, 8],
    tileWidth: 10,
    tileHeight: 10,
    isTiled: false,
    crsText: null,
    geoTransform: null,
    worldBounds: null,
    report: report(),
  };
}

function pdfDataset(): PdfDocumentDataset {
  return {
    id: 'pdf-1',
    name: 'plans.pdf',
    meta: meta('plans.pdf', 'pdf'),
    pageCount: 1,
    pages: [{ pageIndex: 0, widthPt: 72, heightPt: 72, widthPx150: 150, heightPx150: 150, rotation: 0 }],
    title: null,
    creator: null,
    producer: null,
    creationDate: null,
    modificationDate: null,
    report: report(),
  };
}

function pointCloudDataset(): PointCloudDataset {
  return {
    id: 'las-1',
    name: 'scan.las',
    meta: meta('scan.las', 'las'),
    lasVersion: '1.4',
    pointFormat: 7,
    pointRecordLength: 36,
    pointCount: 100,
    offsetToPointData: 0,
    vlrCount: 0,
    scale: [0.01, 0.01, 0.01],
    offset: [0, 0, 0],
    bounds: { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 },
    attributes: {
      hasIntensity: true,
      hasReturns: true,
      hasClassification: true,
      hasClassificationFlags: false,
      hasUserData: false,
      hasScanAngle: false,
      hasPointSourceId: false,
      hasGpsTime: false,
      hasRgb: false,
      intensityRange: [0, 1],
      rgbRange: null,
      sampledPoints: 100,
      classificationCounts: { '2': 100 },
      returnNumberCounts: { '1': 100 },
      numberOfReturnsCounts: { '1': 100 },
      userDataCounts: {},
    },
    pointDensityPerSqFt: null,
    octree: undefined,
    report: report(),
  };
}

function dxfEntry(handle: string, drapeTarget: string | null = null): DxfEntry {
  return {
    handle,
    name: handle,
    sizeBytes: null,
    entityCount: 1,
    pointCount: 0,
    skippedSummary: '',
    drapeTarget,
    zMode: drapeTarget ? 'drape' : 'native',
    offSurfaceCount: 0,
    visible: true,
    layers: [{ name: 'C-ROAD', on: true, color: '#112233', opacity: 1, linetype: 'CONTINUOUS', lineweight: -3, entityCount: 1, elevatedCount: 1 }],
  };
}

function geotiffEntry(handle: string, drapeTarget: string | null = null): GeotiffEntry {
  return {
    handle,
    name: handle,
    sizeBytes: null,
    width: 10,
    height: 20,
    samplesPerPixel: 3,
    crsText: null,
    pixelScale: null,
    worldBounds: null,
    drapeTarget,
    visible: true,
    opacity: 1,
  };
}

function pdfSheet(handle: string, drapeTargetSurfaceId: string | null = null): PdfSheetEntry {
  return {
    handle,
    fileId: 'pdf-file',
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
    opacityPct: 100,
    whiteThreshold: 240,
    draped: drapeTargetSurfaceId !== null,
    drapeTargetSurfaceId,
    widthPx150: 150,
    heightPx150: 150,
    relativeLayoutPx: { x: 0, y: 0 },
  };
}

function pointCloudEntry(handle: string): PointCloudEntry {
  return {
    handle,
    name: handle,
    sizeBytes: null,
    pointCount: 100,
    pointFormat: 7,
    lasVersion: '1.4',
    bounds: { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 },
    pointDensityPerSqFt: null,
    visible: true,
    pointSize: 2,
    density: 100,
    displayMode: 'elevation',
    hasRgb: false,
    presentClasses: [2],
    classFilter: { 2: true },
    presentReturns: [1],
    multiReturn: false,
    returnsFilter: { first: true, last: true, intermediate: true },
    geotiffSource: null,
  };
}

function createEngine() {
  return {
    addSurface: vi.fn((model: SurfaceModel) => `surface-${model.name}`),
    derivedBoundaryInfo: vi.fn(() => ({ holeCount: 2 })),
    setActiveSurface: vi.fn(),
    applyDisplay: vi.fn(),
    getSurfaceModel: vi.fn((handle: string) => (handle === 's1' ? surfaceModel('Surface 1', 'Source One.xml') : null)),
    setEditMode: vi.fn(),
    setEditTool: vi.fn(),
    clearEditSelection: vi.fn(),
    removeSurface: vi.fn(),
    addDxf: vi.fn(() => 'dxf-1'),
    drapeDxf: vi.fn(() => ({ offSurfaceVertices: 0, perLayerMisses: {} })),
    applyDxfDisplay: vi.fn(),
    removeDxf: vi.fn(),
    addGeotiff: vi.fn(() => 'geo-1'),
    setGeotiffDisplay: vi.fn(),
    setGeotiffTarget: vi.fn(),
    removeGeotiff: vi.fn(),
    addPdf: vi.fn(),
    setPdfRenderOrder: vi.fn(),
    setPdfDisplay: vi.fn(),
    updatePdfSheet: vi.fn(),
    setPdfDrapeTarget: vi.fn(),
    removePdf: vi.fn(),
    addPointCloud: vi.fn(() => 'pc-1'),
    setPointCloudDisplay: vi.fn(),
    setPointCloudDensity: vi.fn(),
    removePointCloud: vi.fn(),
  };
}

function resetState() {
  useAppStore.setState({
    leftOpen: false,
    rightOpen: false,
    leftTab: 'surface',
    sceneMode: 'world3d',
    activePdfSceneKind: null,
    activeSceneObjectHandle: null,
    cameraMode: 'orbit',
    placingPdfHandle: null,
    prePlacementCameraMode: 'orbit',
    hoverArmed: false,
    hoverHeight: 5,
    hoverSpeed: 15,
    zoomSensitivity3D: 1,
    exaggeration: 1,
    sunAzimuth: 315,
    sunAltitude: 45,
    masterGates: { faces: true, edges: true, vertices: true, breaklines: true, boundary: true, labels: true },
    surfaces: [],
    activeHandle: null,
    importNotes: {},
    dxfs: [],
    geotiffs: [],
    geotiffGroups: [],
    pdfSheets: [],
    pdfGroups: [],
    pointClouds: [],
    dxfMasterOn: true,
    dxfDensify: 5,
    lastDxfZMode: null,
    editSurfaceHandle: null,
    editSelection: null,
    editUndoStack: [],
    editModifiedVertexIds: [],
    editMessage: null,
    editDragging: false,
    editTool: 'editPoint',
    showCanvasToolbar: false,
    editPanelSnapshot: null,
    units: 'US Survey Ft',
    importJob: null,
    exportJob: null,
    notesHandle: null,
    progress: null,
    labelNote: null,
    cursor: null,
    fps: null,
  });
  engineHolder.current = createEngine() as never;
}

describe('Stage 2 characterization safety net', () => {
  beforeEach(() => {
    resetState();
  });

  it('keeps activeHandle surface-owned: surface add/select/remove change it, other object adds do not', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));

    expect(useAppStore.getState().activeHandle).toBe('s2');

    setActiveSurface('s1');
    expect(useAppStore.getState().activeHandle).toBe('s1');
    expect(engineHolder.current?.setActiveSurface).toHaveBeenCalledWith('s1');

    useAppStore.getState().addDxfEntry(dxfEntry('d1'));
    useAppStore.getState().addGeotiffEntry(geotiffEntry('g1'));
    useAppStore.getState().addPdfSheets([pdfSheet('p1')]);
    useAppStore.getState().addPointCloudEntry(pointCloudEntry('pc1'));
    expect(useAppStore.getState().activeHandle).toBe('s1');

    removeSurface('s1');
    expect(useAppStore.getState().activeHandle).toBe('s2');
    expect(engineHolder.current?.removeSurface).toHaveBeenCalledWith('s1');
    expect(engineHolder.current?.setActiveSurface).toHaveBeenLastCalledWith('s2');
  });

  it('targets edit mode to editSurfaceHandle first, then activeHandle for single-action tools', () => {
    useAppStore.setState({ surfaces: [surfaceEntry('s1'), surfaceEntry('s2')], activeHandle: 's1' });

    triggerSingleEditTool('swapEdge');
    expect(useAppStore.getState().editSurfaceHandle).toBe('s1');
    expect(useAppStore.getState().showCanvasToolbar).toBe(false);
    expect(engineHolder.current?.setEditMode).toHaveBeenCalledWith('s1');

    enterEditMode('s2');
    triggerSingleEditTool('removeFence');
    expect(useAppStore.getState().editSurfaceHandle).toBe('s2');
    expect(engineHolder.current?.setEditMode).not.toHaveBeenLastCalledWith('s1');
    expect(engineHolder.current?.setEditTool).toHaveBeenLastCalledWith('removeFence');
  });

  it('builds the surface export job from the requested handle and engine model', () => {
    useAppStore.setState({
      surfaces: [{ ...surfaceEntry('s1'), name: 'Surface 1', dirty: true }],
      editUndoStack: [
        { type: 'moveVertex', surfaceId: 's1', vertexId: 7, oldXYZ: [0, 0, 0], newXYZ: [0, 0, 1] },
        { type: 'swapEdge', surfaceId: 's1', beforeIndices: [0, 1, 2, 2, 1, 3], afterIndices: [0, 1, 3, 0, 3, 2] },
        { type: 'moveVertex', surfaceId: 'other', vertexId: 99, oldXYZ: [0, 0, 0], newXYZ: [0, 0, 1] },
      ],
    });

    beginSurfaceExport('s1');

    expect(useAppStore.getState().exportJob).toEqual({
      surfaceHandle: 's1',
      fileName: 'Source_One_edited.xml',
      surfaceName: 'Surface 1',
      modifiedVertexCount: 5,
      triangulationPreserved: true,
      breaklineCount: 1,
      boundaryCount: 1,
      contourCount: 1,
    });
  });

  it('defaults drape targets to activeHandle for DXF and GeoTIFF imports while PDF imports start undraped', () => {
    const file = new File(['x'], 'ortho.tif');
    useAppStore.setState({
      surfaces: [surfaceEntry('s1')],
      activeHandle: 's1',
      importJob: { fileName: 'linework.dxf', fileSize: 123, phase: 'findings', format: 'dxf', dxf: dxfDataset() },
    });

    confirmDxfImport();
    expect(engineHolder.current?.drapeDxf).toHaveBeenCalledWith('dxf-1', 's1', 5);
    expect(useAppStore.getState().dxfs[0]?.drapeTarget).toBe('s1');
    expect(useAppStore.getState().activeHandle).toBe('s1');

    useAppStore.setState({
      importJob: { fileName: 'ortho.tif', fileSize: 456, sourceFile: file, phase: 'findings', format: 'geotiff', geotiff: geotiffDataset() },
    });
    confirmGeotiffImport();
    expect(engineHolder.current?.addGeotiff).toHaveBeenCalledWith(expect.anything(), file, 's1');
    expect(useAppStore.getState().geotiffs[0]?.drapeTarget).toBe('s1');
    expect(useAppStore.getState().activeHandle).toBe('s1');

    useAppStore.setState({
      importJob: { fileName: 'plans.pdf', sourceFile: new File(['x'], 'plans.pdf'), phase: 'findings', format: 'pdf', pdf: pdfDataset(), pdfLoadMode: 'individual' },
    });
    confirmPdfImport();
    expect(useAppStore.getState().pdfSheets[0]?.drapeTargetSurfaceId).toBeNull();
    expect(useAppStore.getState().pdfSheets[0]?.draped).toBe(false);
    expect(useAppStore.getState().activeHandle).toBe('s1');
  });

  it('pairs surface add, visibility patch, and removal with ViewerEngine calls', () => {
    const handle = addSurfaceToScene(surfaceModel('Existing'), 'existing.xml', 42);

    expect(handle).toBe('surface-Existing');
    expect(useAppStore.getState().surfaces[0]).toMatchObject({
      handle: 'surface-Existing',
      sizeBytes: 42,
      holes: 2,
      boundariesDefined: 1,
    });
    expect(engineHolder.current?.setActiveSurface).toHaveBeenCalledWith('surface-Existing');
    expect(engineHolder.current?.applyDisplay).toHaveBeenCalledWith('surface-Existing', expect.objectContaining({ visible: true }));

    setSurfaceVisible('surface-Existing', false);
    expect(useAppStore.getState().surfaces[0]?.display.visible).toBe(false);
    expect(engineHolder.current?.applyDisplay).toHaveBeenLastCalledWith('surface-Existing', expect.objectContaining({ visible: false }));

    removeSurface('surface-Existing');
    expect(useAppStore.getState().surfaces).toHaveLength(0);
    expect(engineHolder.current?.removeSurface).toHaveBeenCalledWith('surface-Existing');
    expect(engineHolder.current?.setActiveSurface).toHaveBeenLastCalledWith(null);
  });

  it('pairs DXF, GeoTIFF, PDF, and point cloud patches/removals with ViewerEngine calls', () => {
    useAppStore.setState({
      dxfs: [dxfEntry('d1')],
      geotiffs: [geotiffEntry('g1')],
      pdfSheets: [pdfSheet('p1')],
      pointClouds: [pointCloudEntry('pc1')],
    });

    removeDxf('d1');
    expect(useAppStore.getState().dxfs).toHaveLength(0);
    expect(engineHolder.current?.removeDxf).toHaveBeenCalledWith('d1');

    setGeotiffVisible('g1', false);
    setGeotiffOpacity('g1', 0.25);
    setGeotiffTarget('g1', 's1');
    expect(useAppStore.getState().geotiffs[0]).toMatchObject({ visible: false, opacity: 0.25, drapeTarget: 's1' });
    expect(engineHolder.current?.setGeotiffDisplay).toHaveBeenLastCalledWith('g1', false, 0.25);
    expect(engineHolder.current?.setGeotiffTarget).toHaveBeenCalledWith('g1', 's1');
    removeGeotiff('g1');
    expect(engineHolder.current?.removeGeotiff).toHaveBeenCalledWith('g1');

    setPdfVisible('p1', false);
    setPdfOpacity('p1', 35);
    setPdfDrapeTarget('p1', 's1');
    expect(useAppStore.getState().pdfSheets[0]).toMatchObject({ visible: false, opacityPct: 35, draped: true, drapeTargetSurfaceId: 's1' });
    expect(engineHolder.current?.setPdfDisplay).toHaveBeenLastCalledWith('p1', false, 35);
    expect(engineHolder.current?.setPdfDrapeTarget).toHaveBeenCalledWith('p1', 's1');
    removePdfSheet('p1');
    expect(engineHolder.current?.removePdf).toHaveBeenCalledWith('p1');

    setPointCloudVisible('pc1', false);
    setPointCloudPointSize('pc1', 99);
    setPointCloudDensity('pc1', 5);
    expect(useAppStore.getState().pointClouds[0]).toMatchObject({ visible: false, pointSize: 5, density: 10 });
    expect(engineHolder.current?.setPointCloudDisplay).toHaveBeenLastCalledWith('pc1', false, 5);
    expect(engineHolder.current?.setPointCloudDensity).toHaveBeenCalledWith('pc1', 0.1);
    removePointCloud('pc1');
    expect(engineHolder.current?.removePointCloud).toHaveBeenCalledWith('pc1');
  });

  it('adds point clouds without changing activeHandle', () => {
    useAppStore.setState({
      surfaces: [surfaceEntry('s1')],
      activeHandle: 's1',
      importJob: { fileName: 'scan.las', phase: 'findings', format: 'las', pointCloud: pointCloudDataset() },
    });

    confirmPointCloudImport();

    expect(useAppStore.getState().pointClouds[0]).toMatchObject({
      handle: 'pc-1',
      displayMode: 'elevation',
      pointSize: 2,
      density: 100,
    });
    expect(useAppStore.getState().activeHandle).toBe('s1');
  });
});

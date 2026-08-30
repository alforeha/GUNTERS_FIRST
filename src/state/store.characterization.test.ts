// Stage 2 Phase 2 workstream 2A - characterization tests for the store seams that
// single-object selection is about to sit next to. These assert CURRENT behavior only;
// nothing here proposes or reserves a shape for the Phase 2 selection state.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  defaultDisplaySettings,
  useAppStore,
  type DxfEntry,
  type GeotiffEntry,
  type ImportNote,
  type PdfSheetEntry,
  type PointCloudEntry,
  type SurfaceEntry,
} from './store';

function surfaceEntry(handle: string): SurfaceEntry {
  return {
    handle,
    name: `Surface ${handle}`,
    points: 4,
    faces: 2,
    breaklines: 0,
    boundariesDefined: 0,
    holes: 0,
    hasFaces: true,
    sizeBytes: null,
    dirty: false,
    display: defaultDisplaySettings(true),
  };
}

function dxfEntry(handle: string, drapeTarget: string | null = null): DxfEntry {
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
    layers: [],
  };
}

function geotiffEntry(handle: string): GeotiffEntry {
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
    drapeTarget: null,
    visible: true,
    opacity: 1,
  };
}

function pdfSheetEntry(handle: string, fileId: string, pageIndex: number): PdfSheetEntry {
  return {
    handle,
    fileId,
    pageIndex,
    label: `${fileId} p.${pageIndex + 1}`,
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
    draped: false,
    drapeTargetSurfaceId: null,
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
    pointSize: 2,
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

function note(fileName: string): ImportNote {
  return {
    fileName,
    surfaceName: fileName,
    meta: { fileName, format: 'synthetic', units: { linear: 'usSurveyFoot', raw: 'usSurveyFoot' } },
    report: {
      counts: {},
      triangulationPreserved: true,
      warnings: [],
      infos: [],
      unknownElements: {},
    },
  };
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
    editSurfaceHandle: null,
    editSelection: null,
    editUndoStack: [],
    editModifiedVertexIds: [],
    editMessage: null,
    editDragging: false,
    editTool: 'editPoint',
    showCanvasToolbar: false,
    editPanelSnapshot: null,
    sceneMode: 'world3d',
    activePdfSceneKind: null,
    activeSceneObjectHandle: null,
  });
}

// ---------------------------------------------------------------------------
// Subject a: activeHandle
// ---------------------------------------------------------------------------
describe('characterization: activeHandle', () => {
  beforeEach(resetStore);

  it('is null until a surface is added and then names the newest surface', () => {
    expect(useAppStore.getState().activeHandle).toBeNull();

    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    expect(useAppStore.getState().activeHandle).toBe('s1');

    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    expect(useAppStore.getState().activeHandle).toBe('s2');
  });

  it('names a surface handle only - other dataset kinds never write it', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));

    useAppStore.getState().addDxfEntry(dxfEntry('d1'));
    useAppStore.getState().addGeotiffEntry(geotiffEntry('g1'));
    useAppStore.getState().addPdfSheets([pdfSheetEntry('p1', 'file-1', 0)]);
    useAppStore.getState().addPointCloudEntry(pointCloudEntry('c1'));

    expect(useAppStore.getState().activeHandle).toBe('s1');
  });

  it('setActive only moves activeHandle and leaves edit state alone', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().enterEditMode('s2');

    useAppStore.getState().setActive('s1');

    expect(useAppStore.getState().activeHandle).toBe('s1');
    expect(useAppStore.getState().editSurfaceHandle).toBe('s2');
  });

  it('promotes surfaces[0] when the active surface is removed', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s3'));
    useAppStore.getState().setActive('s2');

    useAppStore.getState().removeSurfaceEntry('s2');

    expect(useAppStore.getState().activeHandle).toBe('s1');
    expect(useAppStore.getState().surfaces.map((s) => s.handle)).toEqual(['s1', 's3']);
  });

  it('leaves activeHandle alone when a non-active surface is removed', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));

    useAppStore.getState().removeSurfaceEntry('s1');

    expect(useAppStore.getState().activeHandle).toBe('s2');
  });

  it('falls back to null when the last surface is removed', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));

    useAppStore.getState().removeSurfaceEntry('s1');

    expect(useAppStore.getState().activeHandle).toBeNull();
  });

  it('tears down edit state for the removed surface and reassigns activeHandle', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().enterEditMode('s2');
    useAppStore.getState().pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's2',
      vertexId: 5,
      oldXYZ: [0, 0, 0],
      newXYZ: [0, 0, 1],
    });
    useAppStore.getState().setShowCanvasToolbar(true);

    useAppStore.getState().removeSurfaceEntry('s2');

    const state = useAppStore.getState();
    expect(state.activeHandle).toBe('s1');
    expect(state.editSurfaceHandle).toBeNull();
    expect(state.editSelection).toBeNull();
    expect(state.editUndoStack).toHaveLength(0);
    expect(state.editModifiedVertexIds).toHaveLength(0);
    expect(state.showCanvasToolbar).toBe(false);
  });

  it('keeps the edit session when some other surface is removed', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().enterEditMode('s2');
    useAppStore.getState().pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's2',
      vertexId: 5,
      oldXYZ: [0, 0, 0],
      newXYZ: [0, 0, 1],
    });

    useAppStore.getState().removeSurfaceEntry('s1');

    expect(useAppStore.getState().editSurfaceHandle).toBe('s2');
    expect(useAppStore.getState().editUndoStack).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Subject b: expanded-row state in the left panel
// ---------------------------------------------------------------------------
describe('characterization: left panel expanded-row state', () => {
  beforeEach(resetStore);

  it('is not store state today - the store exposes no expanded key', () => {
    const keys = Object.keys(useAppStore.getState());
    expect(keys.filter((key) => key.toLowerCase().includes('expand'))).toEqual([]);
  });

  it('has no store-level link to the active surface', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));

    useAppStore.getState().setActive('s1');

    // Nothing in the store records which row is open; LeftPanel owns that in React state.
    const keys = Object.keys(useAppStore.getState());
    expect(keys).not.toContain('expandedHandle');
  });
});

// ---------------------------------------------------------------------------
// Subject c: surface edit targeting
// ---------------------------------------------------------------------------
describe('characterization: surface edit targeting', () => {
  beforeEach(resetStore);

  it('enterEditMode retargets activeHandle onto the edited surface', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().setActive('s1');

    useAppStore.getState().enterEditMode('s2');

    expect(useAppStore.getState().activeHandle).toBe('s2');
    expect(useAppStore.getState().editSurfaceHandle).toBe('s2');
    expect(useAppStore.getState().editTool).toBe('editPoint');
  });

  it('exitEditMode leaves activeHandle where entering edit mode put it', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().setActive('s1');
    useAppStore.getState().enterEditMode('s2');

    useAppStore.getState().exitEditMode();

    expect(useAppStore.getState().activeHandle).toBe('s2');
    expect(useAppStore.getState().editSurfaceHandle).toBeNull();
    expect(useAppStore.getState().editPanelSnapshot).toBeNull();
  });

  it('keeps one shared undo stack and derives modified ids for the edited surface', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s2'));
    useAppStore.getState().pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's1',
      vertexId: 11,
      oldXYZ: [0, 0, 0],
      newXYZ: [0, 0, 1],
    });
    useAppStore.getState().pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's2',
      vertexId: 22,
      oldXYZ: [0, 0, 0],
      newXYZ: [0, 0, 1],
    });

    useAppStore.getState().enterEditMode('s1');
    expect(useAppStore.getState().editModifiedVertexIds).toEqual([11]);

    useAppStore.getState().enterEditMode('s2');
    expect(useAppStore.getState().editModifiedVertexIds).toEqual([22]);
    expect(useAppStore.getState().editUndoStack).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// Subject d: RightPanel routing state
// ---------------------------------------------------------------------------
describe('characterization: right panel routing state', () => {
  beforeEach(resetStore);

  it('defaults to the world 3D scene', () => {
    expect(useAppStore.getState().sceneMode).toBe('world3d');
    expect(useAppStore.getState().activePdfSceneKind).toBeNull();
    expect(useAppStore.getState().activeSceneObjectHandle).toBeNull();
  });

  it('openPdfScene sets scene mode, kind and the scene object handle together', () => {
    useAppStore.getState().openPdfScene('pdf-group-1', 'group');
    expect(useAppStore.getState().sceneMode).toBe('pdf2d');
    expect(useAppStore.getState().activePdfSceneKind).toBe('group');
    expect(useAppStore.getState().activeSceneObjectHandle).toBe('pdf-group-1');

    useAppStore.getState().openPdfScene('p1', 'calibrate');
    expect(useAppStore.getState().activePdfSceneKind).toBe('calibrate');
    expect(useAppStore.getState().activeSceneObjectHandle).toBe('p1');

    useAppStore.getState().openPdfScene('p1', 'orient');
    expect(useAppStore.getState().activePdfSceneKind).toBe('orient');
  });

  it('returnToWorldScene clears every routing field', () => {
    useAppStore.getState().openPdfScene('p1', 'calibrate');

    useAppStore.getState().returnToWorldScene();

    expect(useAppStore.getState().sceneMode).toBe('world3d');
    expect(useAppStore.getState().activePdfSceneKind).toBeNull();
    expect(useAppStore.getState().activeSceneObjectHandle).toBeNull();
  });

  it('is independent of activeHandle', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().openPdfScene('p1', 'calibrate');

    useAppStore.getState().setActive('s1');

    expect(useAppStore.getState().sceneMode).toBe('pdf2d');
    expect(useAppStore.getState().activePdfSceneKind).toBe('calibrate');
  });

  it('removing the sheet that owns the open single-sheet scene returns to world3d', () => {
    useAppStore.getState().addPdfSheets([pdfSheetEntry('p1', 'file-1', 0)]);
    useAppStore.getState().openPdfScene('p1', 'calibrate');

    useAppStore.getState().removePdfSheet('p1');

    expect(useAppStore.getState().sceneMode).toBe('world3d');
    expect(useAppStore.getState().activePdfSceneKind).toBeNull();
    expect(useAppStore.getState().activeSceneObjectHandle).toBeNull();
  });

  it('leaves an open PDF scene alone when a different sheet is removed', () => {
    useAppStore
      .getState()
      .addPdfSheets([pdfSheetEntry('p1', 'file-1', 0), pdfSheetEntry('p2', 'file-1', 1)]);
    useAppStore.getState().openPdfScene('p1', 'calibrate');

    useAppStore.getState().removePdfSheet('p2');

    expect(useAppStore.getState().sceneMode).toBe('pdf2d');
    expect(useAppStore.getState().activeSceneObjectHandle).toBe('p1');
  });

  it('leaves a stale group scene handle behind when the open group is dissolved', () => {
    useAppStore.getState().addPdfSheets(
      [pdfSheetEntry('p1', 'file-1', 0), pdfSheetEntry('p2', 'file-1', 1)],
      { id: 'grp-1', label: 'Doc', sheetIds: ['p1', 'p2'], opacityPct: 100 },
    );
    useAppStore.getState().openPdfScene('grp-1', 'group');

    // Removing a member drops the group below two sheets, which dissolves it,
    // but the routing fields are only reset for a direct sheet-handle match.
    useAppStore.getState().removePdfSheet('p2');

    expect(useAppStore.getState().pdfGroups).toHaveLength(0);
    expect(useAppStore.getState().sceneMode).toBe('pdf2d');
    expect(useAppStore.getState().activeSceneObjectHandle).toBe('grp-1');
  });

  it('leaves a stale group scene handle behind when removePdfGroup is called directly', () => {
    useAppStore.getState().addPdfSheets(
      [pdfSheetEntry('p1', 'file-1', 0), pdfSheetEntry('p2', 'file-1', 1)],
      { id: 'grp-1', label: 'Doc', sheetIds: ['p1', 'p2'], opacityPct: 100 },
    );
    useAppStore.getState().openPdfScene('grp-1', 'group');

    useAppStore.getState().removePdfGroup('grp-1');

    expect(useAppStore.getState().sceneMode).toBe('pdf2d');
    expect(useAppStore.getState().activeSceneObjectHandle).toBe('grp-1');
  });
});

// ---------------------------------------------------------------------------
// Subject g (store half): what deletion cleans up today
// ---------------------------------------------------------------------------
describe('characterization: store-side deletion cleanup', () => {
  beforeEach(resetStore);

  it('drops the import note and clears notesHandle for every dataset kind', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'), note('s1.xml'));
    useAppStore.getState().addDxfEntry(dxfEntry('d1'), note('d1.dxf'));
    useAppStore.getState().addGeotiffEntry(geotiffEntry('g1'), note('g1.tif'));
    useAppStore.getState().addPdfSheets([pdfSheetEntry('p1', 'file-1', 0)], null, note('p1.pdf'));
    useAppStore.getState().addPointCloudEntry(pointCloudEntry('c1'), note('c1.las'));
    expect(Object.keys(useAppStore.getState().importNotes).sort()).toEqual([
      'c1',
      'd1',
      'g1',
      'p1',
      's1',
    ]);

    for (const handle of ['s1', 'd1', 'g1', 'p1', 'c1']) {
      useAppStore.getState().setNotesHandle(handle);
      if (handle === 's1') useAppStore.getState().removeSurfaceEntry(handle);
      if (handle === 'd1') useAppStore.getState().removeDxfEntry(handle);
      if (handle === 'g1') useAppStore.getState().removeGeotiffEntry(handle);
      if (handle === 'p1') useAppStore.getState().removePdfSheet(handle);
      if (handle === 'c1') useAppStore.getState().removePointCloudEntry(handle);
      expect(useAppStore.getState().notesHandle).toBeNull();
    }

    expect(useAppStore.getState().importNotes).toEqual({});
  });

  it('prunes GeoTIFF group membership and dissolves groups under two members', () => {
    useAppStore.getState().addGeotiffEntry(geotiffEntry('g1'));
    useAppStore.getState().addGeotiffEntry(geotiffEntry('g2'));
    useAppStore.getState().addGeotiffEntry(geotiffEntry('g3'));
    useAppStore.getState().addGeotiffGroup({
      id: 'grp-1',
      name: 'Mosaic',
      handles: ['g1', 'g2', 'g3'],
      visible: true,
      opacity: 1,
      drapeTarget: null,
    });

    useAppStore.getState().removeGeotiffEntry('g3');
    expect(useAppStore.getState().geotiffGroups[0]?.handles).toEqual(['g1', 'g2']);

    useAppStore.getState().removeGeotiffEntry('g2');
    expect(useAppStore.getState().geotiffGroups).toHaveLength(0);
    expect(useAppStore.getState().geotiffs.map((g) => g.handle)).toEqual(['g1']);
  });

  it('prunes PDF group membership and dissolves groups under two sheets', () => {
    useAppStore.getState().addPdfSheets(
      [
        pdfSheetEntry('p1', 'file-1', 0),
        pdfSheetEntry('p2', 'file-1', 1),
        pdfSheetEntry('p3', 'file-1', 2),
      ],
      { id: 'grp-1', label: 'Doc', sheetIds: ['p1', 'p2', 'p3'], opacityPct: 100 },
    );

    useAppStore.getState().removePdfSheet('p3');
    expect(useAppStore.getState().pdfGroups[0]?.sheetIds).toEqual(['p1', 'p2']);

    useAppStore.getState().removePdfSheet('p2');
    expect(useAppStore.getState().pdfGroups).toHaveLength(0);
    expect(useAppStore.getState().pdfSheets.map((s) => s.handle)).toEqual(['p1']);
  });

  it('leaves the surviving sheet groupId pointing at the dissolved group', () => {
    const sheets = [pdfSheetEntry('p1', 'file-1', 0), pdfSheetEntry('p2', 'file-1', 1)];
    for (const sheet of sheets) sheet.groupId = 'grp-1';
    useAppStore
      .getState()
      .addPdfSheets(sheets, { id: 'grp-1', label: 'Doc', sheetIds: ['p1', 'p2'], opacityPct: 100 });

    useAppStore.getState().removePdfSheet('p2');

    expect(useAppStore.getState().pdfGroups).toHaveLength(0);
    expect(useAppStore.getState().pdfSheets[0]?.groupId).toBe('grp-1');
  });

  it('does not clear drape targets that point at a removed surface', () => {
    useAppStore.getState().addSurfaceEntry(surfaceEntry('s1'));
    useAppStore.getState().addDxfEntry(dxfEntry('d1', 's1'));
    useAppStore.getState().addGeotiffEntry({ ...geotiffEntry('g1'), drapeTarget: 's1' });

    useAppStore.getState().removeSurfaceEntry('s1');

    // The store is a plain data model - importController.removeSurface owns this cleanup.
    expect(useAppStore.getState().dxfs[0]?.drapeTarget).toBe('s1');
    expect(useAppStore.getState().geotiffs[0]?.drapeTarget).toBe('s1');
  });
});

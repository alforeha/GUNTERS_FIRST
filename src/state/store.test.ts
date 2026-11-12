import { beforeEach, describe, expect, it } from 'vitest';
import {
  WORKSPACE_OBJECT_KINDS,
  createWorkspaceObjectId,
  workspaceObjectIdKey,
  parseWorkspaceObjectIdKey,
} from '../core/workspace/identity';
import type { Boundary } from '../core/boundary/types';
import { LeftPanel } from '../ui/LeftPanel';
import {
  defaultDisplaySettings,
  useAppStore,
  type BoundaryBlockEntry,
  type DxfEntry,
  type GeotiffEntry,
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

function dxfEntry(handle: string): DxfEntry {
  return {
    handle,
    name: `${handle}.dxf`,
    sizeBytes: null,
    entityCount: 1,
    pointCount: 0,
    skippedSummary: '',
    drapeTarget: null,
    zMode: 'native',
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
    width: 100,
    height: 100,
    samplesPerPixel: 3,
    crsText: null,
    pixelScale: null,
    worldBounds: null,
    drapeTarget: null,
    visible: true,
    opacity: 1,
  };
}

function boundaryBlockEntry(handle: string): BoundaryBlockEntry {
  return {
    handle,
    id: handle,
    name: `Block ${handle}`,
    points: [
      { x: 3510094.125, y: 1572030.5, z: 0 },
      { x: 3510194.125, y: 1572030.5, z: 0 },
    ],
    segments: [{ startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'course-1', recordDirection: 90, recordDistance: 100 }],
    basePoint: { x: 3510094.125, y: 1572030.5, z: 0 },
    monuments: [],
    labelMode: 'direction-distance',
    directionMode: 'bearing',
    labels: [{ text: 'N 90-00-00.00 E  100.00', segmentIndex: 0 }],
    transform: { translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1 },
    visible: true,
    colour: '#e84f8a',
    opacity: 1,
  };
}

function boundary(id: string): Boundary {
  return {
    id,
    name: `Boundary ${id}`,
    pobSheetPx: { x: 10, y: 20 },
    courses: [{ id: `${id}-course-1`, direction: 90, distance: 100, layer: 'BOUNDARY' }],
    directionMode: 'bearing',
    labelMode: 'direction-distance',
    visible: true,
    colour: '#e84f8a',
    opacity: 1,
  };
}

function pdfSheetEntry(handle: string): PdfSheetEntry {
  return {
    handle,
    fileId: 'file-1',
    pageIndex: 0,
    label: 'file-1 p.1',
    visible: true,
    groupId: null,
    calibration: null,
    orientation: null,
    placement: null,
    borderCrop: null,
    blockOuts: [],
    boundaries: [],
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

function resetSelectionFixture(): void {
  useAppStore.setState({
    surfaces: [surfaceEntry('s1'), surfaceEntry('s2')],
    activeHandle: 's1',
    selection: null,
    dxfs: [dxfEntry('d1'), dxfEntry('d2')],
    geotiffs: [geotiffEntry('g1'), geotiffEntry('g2'), geotiffEntry('g3')],
    geotiffGroups: [
      {
        id: 'gg1',
        name: 'Mosaic 1',
        handles: ['g1', 'g2'],
        visible: true,
        opacity: 1,
        drapeTarget: null,
      },
      {
        id: 'gg2',
        name: 'Mosaic 2',
        handles: ['g2', 'g3'],
        visible: true,
        opacity: 1,
        drapeTarget: null,
      },
    ],
    pdfSheets: [pdfSheetEntry('p1'), pdfSheetEntry('p2'), pdfSheetEntry('p3')],
    pdfGroups: [
      { id: 'pg1', label: 'Plan 1', sheetIds: ['p1', 'p2'], opacityPct: 100 },
      { id: 'pg2', label: 'Plan 2', sheetIds: ['p2', 'p3'], opacityPct: 100 },
    ],
    pointClouds: [pointCloudEntry('c1'), pointCloudEntry('c2')],
    boundaryBlocks: [boundaryBlockEntry('bb-1'), boundaryBlockEntry('bb-2')],
    importNotes: {},
    notesHandle: null,
  });
}

describe('single-object selection store flow', () => {
  beforeEach(resetSelectionFixture);

  it('sets and clears a single selection object', () => {
    const selected = createWorkspaceObjectId('dxf', 'd1');

    useAppStore.getState().setSelection(selected);
    expect(useAppStore.getState().selection).toEqual(selected);

    useAppStore.getState().clearSelection();
    expect(useAppStore.getState().selection).toBeNull();
  });

  it('replaces A with B instead of accumulating multiple selected objects', () => {
    useAppStore.getState().setSelection(createWorkspaceObjectId('surface', 's1'));
    useAppStore.getState().setSelection(createWorkspaceObjectId('dxf', 'd1'));

    expect(useAppStore.getState().selection).toEqual(createWorkspaceObjectId('dxf', 'd1'));
    expect(Array.isArray(useAppStore.getState().selection)).toBe(false);
  });

  it('survives unrelated store updates', () => {
    const selected = createWorkspaceObjectId('pdfSheet', 'p1');
    useAppStore.getState().setSelection(selected);

    useAppStore.getState().setProgress('Loading');
    useAppStore.getState().patchDxfEntry('d1', { visible: false });

    expect(useAppStore.getState().selection).toEqual(selected);
  });

  it('clears selection when the selected object is removed for every selectable kind', () => {
    const cases = [
      ['surface', 's1', () => useAppStore.getState().removeSurfaceEntry('s1')],
      ['dxf', 'd1', () => useAppStore.getState().removeDxfEntry('d1')],
      ['geotiff', 'g3', () => useAppStore.getState().removeGeotiffEntry('g3')],
      ['geotiffGroup', 'gg1', () => useAppStore.getState().removeGeotiffGroup('gg1')],
      ['pdfSheet', 'p1', () => useAppStore.getState().removePdfSheet('p1')],
      ['pdfGroup', 'pg1', () => useAppStore.getState().removePdfGroup('pg1')],
      ['pointCloud', 'c1', () => useAppStore.getState().removePointCloudEntry('c1')],
      ['boundaryBlock', 'bb-1', () => useAppStore.getState().removeBoundaryBlockEntry('bb-1')],
    ] as const;

    for (const [kind, handle, remove] of cases) {
      resetSelectionFixture();
      useAppStore.getState().setSelection(createWorkspaceObjectId(kind, handle));
      remove();
      expect(useAppStore.getState().selection, `${kind}:${handle}`).toBeNull();
    }
  });

  it('leaves selection intact when another object is removed', () => {
    const selected = createWorkspaceObjectId('dxf', 'd2');
    useAppStore.getState().setSelection(selected);

    useAppStore.getState().removeDxfEntry('d1');

    expect(useAppStore.getState().selection).toEqual(selected);
  });

  it('selecting a surface also sets activeHandle to that surface', () => {
    useAppStore.getState().setSelection(createWorkspaceObjectId('surface', 's2'));

    expect(useAppStore.getState().selection).toEqual(createWorkspaceObjectId('surface', 's2'));
    expect(useAppStore.getState().activeHandle).toBe('s2');
  });

  it('selecting non-surface objects leaves activeHandle unchanged', () => {
    const cases = [
      createWorkspaceObjectId('dxf', 'd1'),
      createWorkspaceObjectId('geotiff', 'g3'),
      createWorkspaceObjectId('pdfSheet', 'p1'),
      createWorkspaceObjectId('pointCloud', 'c1'),
      createWorkspaceObjectId('boundaryBlock', 'bb-1'),
    ];

    for (const selected of cases) {
      resetSelectionFixture();
      useAppStore.setState({ activeHandle: 's2' });
      useAppStore.getState().setSelection(selected);

      expect(useAppStore.getState().selection).toEqual(selected);
      expect(useAppStore.getState().activeHandle, `${selected.kind}:${selected.handle}`).toBe('s2');
    }
  });

  it('keeps drape defaults pointed at activeHandle after a non-surface selection', () => {
    useAppStore.setState({ activeHandle: 's2' });
    useAppStore.getState().setSelection(createWorkspaceObjectId('dxf', 'd1'));
    const beforeDefault = useAppStore.getState().activeHandle;

    useAppStore.getState().setImportJob({
      fileName: 'plan.dxf',
      phase: 'findings',
      format: 'dxf',
      dxfTarget: useAppStore.getState().activeHandle,
      geotiffTarget: useAppStore.getState().activeHandle,
    });

    expect(beforeDefault).toBe('s2');
    expect(useAppStore.getState().importJob?.dxfTarget).toBe('s2');
    expect(useAppStore.getState().importJob?.geotiffTarget).toBe('s2');
  });

  it('keeps expansion derived from selection in LeftPanel with no local expansion state', () => {
    const source = LeftPanel.toString();

    expect(source).toContain('const anyExpanded = selection !== null;');
    expect(source).toContain('sectionExpanded: surfaceSectionExpanded');
    expect(source).toContain('onSectionCollapse: clearSelection');
    expect(source).not.toContain('expandedHandle');
    expect(source).not.toContain('setExpandedHandle');
  });

  it('collapsing a selected row clears selection through the shared action', () => {
    useAppStore.getState().setSelection(createWorkspaceObjectId('pdfSheet', 'p1'));

    useAppStore.getState().clearSelection();

    expect(useAppStore.getState().selection).toBeNull();
  });

  it('does not define a selectable boundary object kind', () => {
    expect(WORKSPACE_OBJECT_KINDS).toContain('boundaryBlock');
    expect(WORKSPACE_OBJECT_KINDS).not.toContain('boundary');
    expect(() => parseWorkspaceObjectIdKey('boundary:b1')).toThrow();
  });
});

describe('edit-mode store flow', () => {
  beforeEach(() => {
    useAppStore.setState({
      surfaces: [
        {
          handle: 's1',
          name: 'Surface 1',
          points: 4,
          faces: 2,
          breaklines: 0,
          boundariesDefined: 0,
          holes: 0,
          hasFaces: true,
          sizeBytes: null,
          dirty: false,
          display: defaultDisplaySettings(true),
        },
        {
          handle: 's2',
          name: 'Surface 2',
          points: 4,
          faces: 2,
          breaklines: 0,
          boundariesDefined: 0,
          holes: 0,
          hasFaces: true,
          sizeBytes: null,
          dirty: false,
          display: defaultDisplaySettings(true),
        },
      ],
      dxfs: [],
      geotiffs: [],
      geotiffGroups: [],
      activeHandle: 's1',
      editSurfaceHandle: null,
      editSelection: null,
      editUndoStack: [],
      editModifiedVertexIds: [],
      editMessage: null,
      editDragging: false,
      showCanvasToolbar: false,
      editPanelSnapshot: null,
    });
  });

  it('tracks undo stack and modified vertices for later multi-level expansion', () => {
    const state = useAppStore.getState();
    state.enterEditMode('s1');
    state.pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's1',
      vertexId: 2,
      oldXYZ: [10, 20, 30],
      newXYZ: [10, 20, 31],
    });
    state.pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's1',
      vertexId: 2,
      oldXYZ: [10, 20, 31],
      newXYZ: [10, 20, 32],
    });

    expect(useAppStore.getState().editUndoStack).toHaveLength(2);
    expect(useAppStore.getState().editModifiedVertexIds).toEqual([2]);

    const popped = useAppStore.getState().popEditCommand();
    expect(popped?.newXYZ?.[2]).toBe(32);
    expect(useAppStore.getState().editUndoStack).toHaveLength(1);
  });

  it('keeps dirty history through undo and preserves it across exit and re-entry', () => {
    const state = useAppStore.getState();
    state.enterEditMode('s1');
    state.patchEntry('s1', { dirty: true });
    state.pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's1',
      vertexId: 1,
      oldXYZ: [0, 0, 0],
      newXYZ: [0, 0, 1],
    });
    state.popEditCommand();
    state.exitEditMode();
    state.enterEditMode('s1');

    expect(useAppStore.getState().surfaces[0]?.dirty).toBe(true);
    expect(useAppStore.getState().editSurfaceHandle).toBe('s1');
    expect(useAppStore.getState().editUndoStack).toHaveLength(0);
    expect(useAppStore.getState().editModifiedVertexIds).toHaveLength(0);
  });

  it('keeps edit history for the same surface after exiting edit mode', () => {
    const state = useAppStore.getState();
    state.enterEditMode('s1');
    state.pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's1',
      vertexId: 3,
      oldXYZ: [4, 5, 6],
      newXYZ: [4, 5, 7],
    });
    state.exitEditMode();
    state.enterEditMode('s1');

    expect(useAppStore.getState().editUndoStack).toHaveLength(1);
    expect(useAppStore.getState().editModifiedVertexIds).toEqual([3]);
  });

  it('pops undo commands from the active edit surface only', () => {
    const state = useAppStore.getState();
    state.pushEditCommand({
      type: 'swapEdge',
      surfaceId: 's2',
      edgeVertices: [0, 2],
      beforeIndices: [0, 1, 2, 0, 2, 3],
      afterIndices: [1, 3, 0, 3, 1, 2],
    });
    state.pushEditCommand({
      type: 'moveVertex',
      surfaceId: 's1',
      vertexId: 7,
      oldXYZ: [1, 2, 3],
      newXYZ: [1, 2, 4],
    });
    state.enterEditMode('s1');

    const popped = state.popEditCommandForSurface('s1');

    expect(popped?.surfaceId).toBe('s1');
    expect(popped?.type).toBe('moveVertex');
    expect(useAppStore.getState().editUndoStack).toHaveLength(1);
    expect(useAppStore.getState().editUndoStack[0]?.surfaceId).toBe('s2');
    expect(useAppStore.getState().editModifiedVertexIds).toEqual([]);
  });

  it('tracks canvas-toolbar visibility separately from editTool', () => {
    const state = useAppStore.getState();
    state.setShowCanvasToolbar(true);
    state.enterEditMode('s1');
    state.setEditTool('swapEdge');
    state.setShowCanvasToolbar(false);

    expect(useAppStore.getState().editSurfaceHandle).toBe('s1');
    expect(useAppStore.getState().editTool).toBe('swapEdge');
    expect(useAppStore.getState().showCanvasToolbar).toBe(false);

    state.exitEditMode();
    expect(useAppStore.getState().showCanvasToolbar).toBe(false);
    expect(useAppStore.getState().editTool).toBe('editPoint');
  });
});

describe('geotiff group store flow', () => {
  beforeEach(() => {
    useAppStore.setState({
      surfaces: [],
      dxfs: [],
      geotiffs: [geotiffEntry('g1'), geotiffEntry('g2'), geotiffEntry('g3')],
      geotiffGroups: [],
      importNotes: {},
      notesHandle: null,
    });
  });

  it('stores and dissolves GeoTIFF groups without removing member entries', () => {
    const state = useAppStore.getState();
    state.addGeotiffGroup({
      id: 'group-1',
      name: 'Mosaic 1',
      handles: ['g1', 'g2'],
      visible: true,
      opacity: 0.8,
      drapeTarget: 's1',
    });

    expect(useAppStore.getState().geotiffGroups).toHaveLength(1);

    state.removeGeotiffGroup('group-1');

    expect(useAppStore.getState().geotiffGroups).toHaveLength(0);
    expect(useAppStore.getState().geotiffs.map((entry) => entry.handle)).toEqual(['g1', 'g2', 'g3']);
  });

  it('dissolves groups when deleted GeoTIFF handles leave fewer than two members', () => {
    const state = useAppStore.getState();
    state.addGeotiffGroup({
      id: 'group-1',
      name: 'Mosaic 1',
      handles: ['g1', 'g2'],
      visible: true,
      opacity: 1,
      drapeTarget: null,
    });

    state.removeGeotiffEntry('g1');

    expect(useAppStore.getState().geotiffGroups).toHaveLength(0);
  });
});

describe('boundary store flow', () => {
  beforeEach(() => {
    useAppStore.setState({
      surfaces: [],
      dxfs: [],
      geotiffs: [],
      geotiffGroups: [],
      pdfSheets: [],
      pdfGroups: [],
      pointClouds: [],
      boundaryBlocks: [],
      importNotes: {},
      notesHandle: null,
    });
  });

  it('adds, patches, removes, and toggles boundary blocks', () => {
    const block = boundaryBlockEntry('bb-1');

    useAppStore.getState().addBoundaryBlockEntry(block);
    expect(useAppStore.getState().boundaryBlocks).toEqual([block]);

    useAppStore.getState().patchBoundaryBlockEntry('bb-1', { name: 'Patched Block', opacity: 0.4 });
    expect(useAppStore.getState().boundaryBlocks[0]?.name).toBe('Patched Block');
    expect(useAppStore.getState().boundaryBlocks[0]?.opacity).toBe(0.4);

    useAppStore.getState().setBoundaryBlockVisibility('bb-1', false);
    expect(useAppStore.getState().boundaryBlocks[0]?.visible).toBe(false);

    useAppStore.getState().removeBoundaryBlockEntry('bb-1');
    expect(useAppStore.getState().boundaryBlocks).toEqual([]);
  });

  it('keeps two boundary blocks independent when one is removed', () => {
    const first = boundaryBlockEntry('bb-1');
    const second = boundaryBlockEntry('bb-2');
    useAppStore.getState().addBoundaryBlockEntry(first);
    useAppStore.getState().addBoundaryBlockEntry(second);

    useAppStore.getState().removeBoundaryBlockEntry('bb-1');

    expect(useAppStore.getState().boundaryBlocks).toEqual([second]);
  });

  it('adds, updates, removes, and displays boundaries on their owning sheet', () => {
    useAppStore.getState().addPdfSheets([pdfSheetEntry('p1')]);
    const original = boundary('b1');

    useAppStore.getState().addBoundaryToPdfSheet('p1', original);
    expect(useAppStore.getState().pdfSheets[0]?.boundaries).toEqual([original]);

    useAppStore.getState().patchBoundaryOnPdfSheet('p1', 'b1', { name: 'Updated Boundary' });
    expect(useAppStore.getState().pdfSheets[0]?.boundaries?.[0]?.name).toBe('Updated Boundary');

    useAppStore.getState().setBoundaryVisibilityOnPdfSheet('p1', 'b1', false);
    expect(useAppStore.getState().pdfSheets[0]?.boundaries?.[0]?.visible).toBe(false);

    useAppStore.getState().setBoundaryDisplayOnPdfSheet('p1', 'b1', { colour: '#53c7c0', opacity: 0.5 });
    expect(useAppStore.getState().pdfSheets[0]?.boundaries?.[0]?.colour).toBe('#53c7c0');
    expect(useAppStore.getState().pdfSheets[0]?.boundaries?.[0]?.opacity).toBe(0.5);

    useAppStore.getState().removeBoundaryFromPdfSheet('p1', 'b1');
    expect(useAppStore.getState().pdfSheets[0]?.boundaries).toEqual([]);
  });

  it('keeps boundaries reachable only through their sheet and out of top-level workspace kinds', () => {
    useAppStore.getState().addPdfSheets([pdfSheetEntry('p1')]);
    const sheetBoundary = boundary('b1');
    useAppStore.getState().addBoundaryToPdfSheet('p1', sheetBoundary);

    const state = useAppStore.getState();
    const topLevelArrays = [
      state.surfaces,
      state.dxfs,
      state.geotiffs,
      state.geotiffGroups,
      state.pdfSheets,
      state.pdfGroups,
      state.pointClouds,
      state.boundaryBlocks,
    ];

    expect(state.pdfSheets[0]?.boundaries?.[0]).toBe(sheetBoundary);
    expect(state.boundaryBlocks.some((block) => block.handle === sheetBoundary.id)).toBe(false);
    expect((topLevelArrays.flat() as unknown[]).some((entry) => entry === sheetBoundary)).toBe(false);
    expect(WORKSPACE_OBJECT_KINDS).not.toContain('boundary');
    expect(() => parseWorkspaceObjectIdKey(`boundary:${sheetBoundary.id}`)).toThrow();
  });

  it('deleting a sheet deletes its boundaries but not independent blocks', () => {
    const block = boundaryBlockEntry('bb-from-b1');
    useAppStore.getState().addPdfSheets([pdfSheetEntry('p1')]);
    useAppStore.getState().addBoundaryToPdfSheet('p1', boundary('b1'));
    useAppStore.getState().addBoundaryBlockEntry(block);

    useAppStore.getState().removePdfSheet('p1');

    expect(useAppStore.getState().pdfSheets).toEqual([]);
    expect(useAppStore.getState().boundaryBlocks).toEqual([block]);
  });

  it('round trips a WorkspaceObjectId for a stored boundary block handle', () => {
    const block = boundaryBlockEntry('bb-1');
    useAppStore.getState().addBoundaryBlockEntry(block);

    const id = createWorkspaceObjectId('boundaryBlock', block.handle);
    expect(parseWorkspaceObjectIdKey(workspaceObjectIdKey(id))).toEqual(id);
  });
});

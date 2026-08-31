import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Boundary } from '../core/boundary/types';
import type { ViewerEngine } from '../viewer';
import { engineHolder } from './engineHolder';
import { useAppStore, type PdfSheetEntry } from '../state/store';
import {
  createBoundaryBlockFromPdfBoundary,
  patchBoundaryBlock,
  removeBoundaryBlock,
  setBoundaryBlockVisible,
} from './boundaryController';

function boundary(id: string): Boundary {
  return {
    id,
    name: `Boundary ${id}`,
    pobSheetPx: { x: 500, y: 400 },
    courses: [{ id: `${id}-course`, direction: 90, distance: 25, layer: 'BOUNDARY' }],
    directionMode: 'bearing',
    labelMode: 'direction-distance',
    visible: true,
    colour: '#e84f8a',
    opacity: 1,
  };
}

function pdfSheetEntry(handle: string, sheetBoundary: Boundary): PdfSheetEntry {
  return {
    handle,
    fileId: 'file-1',
    pageIndex: 0,
    label: 'file-1 p.1',
    visible: true,
    groupId: null,
    calibration: { method: 'known-distance', pixelsPerUnit: 100, unit: 'foot', label: '100' },
    orientation: null,
    placement: {
      pairs: [],
      anchorTranslation: { x: 3_510_094.125, y: 1_572_030.5, z: 0 },
      anchorRotationDeg: 0,
      scale: 1,
      residualFt: null,
    },
    borderCrop: null,
    blockOuts: [],
    boundaries: [sheetBoundary],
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
    widthPx150: 1000,
    heightPx150: 800,
    relativeLayoutPx: { x: 0, y: 0 },
  };
}

function createFakeEngine() {
  return {
    addBoundaryBlock: vi.fn((block: { id: string }) => block.id),
    updateBoundaryBlock: vi.fn(),
    removeBoundaryBlock: vi.fn(),
    setBoundaryBlockVisibility: vi.fn(),
  };
}

type FakeEngine = ReturnType<typeof createFakeEngine>;

let engine: FakeEngine;

beforeEach(() => {
  const sheetBoundary = boundary('b1');
  useAppStore.setState({
    pdfSheets: [pdfSheetEntry('p1', sheetBoundary)],
    boundaryBlocks: [],
    importNotes: {},
    notesHandle: null,
  });
  engine = createFakeEngine();
  engineHolder.current = engine as unknown as ViewerEngine;
});

describe('boundaryController', () => {
  it('creates a boundary block in the engine and store as a paired lifecycle action', () => {
    const entry = createBoundaryBlockFromPdfBoundary('p1', 'b1');

    expect(entry).not.toBeNull();
    expect(engine.addBoundaryBlock).toHaveBeenCalledTimes(1);
    expect(engine.addBoundaryBlock.mock.calls[0]?.[0].id).toBe(entry?.handle);
    expect(useAppStore.getState().boundaryBlocks).toEqual([entry]);
  });

  it('removes a boundary block from both store and engine', () => {
    const entry = createBoundaryBlockFromPdfBoundary('p1', 'b1');
    expect(entry).not.toBeNull();

    removeBoundaryBlock(entry!.handle);

    expect(useAppStore.getState().boundaryBlocks).toEqual([]);
    expect(engine.removeBoundaryBlock).toHaveBeenCalledWith(entry!.handle);
  });

  it('patches a boundary block in the store and pushes the updated block to the engine', () => {
    const entry = createBoundaryBlockFromPdfBoundary('p1', 'b1');
    expect(entry).not.toBeNull();

    patchBoundaryBlock(entry!.handle, { name: 'Patched', opacity: 0.5 });

    const stored = useAppStore.getState().boundaryBlocks[0];
    expect(stored?.name).toBe('Patched');
    expect(stored?.opacity).toBe(0.5);
    expect(engine.updateBoundaryBlock).toHaveBeenCalledWith(entry!.handle, stored);
  });

  it('sets boundary block visibility in both store and engine', () => {
    const entry = createBoundaryBlockFromPdfBoundary('p1', 'b1');
    expect(entry).not.toBeNull();

    setBoundaryBlockVisible(entry!.handle, false);

    expect(useAppStore.getState().boundaryBlocks[0]?.visible).toBe(false);
    expect(engine.setBoundaryBlockVisibility).toHaveBeenCalledWith(entry!.handle, false);
  });
});

import { createBlock } from '../core/boundary/createBlock';
import type { BoundaryDisplayPatch } from '../state/store';
import { useAppStore, type BoundaryBlockEntry } from '../state/store';
import { engineHolder } from './engineHolder';

const store = useAppStore;

export function createBoundaryBlockFromPdfBoundary(
  sheetHandle: string,
  boundaryId: string,
): BoundaryBlockEntry | null {
  const state = store.getState();
  const sheet = state.pdfSheets.find((entry) => entry.handle === sheetHandle);
  const boundary = sheet?.boundaries?.find((entry) => entry.id === boundaryId);
  const engine = engineHolder.current;
  if (!sheet || !boundary || !engine) return null;

  const block = createBlock(boundary, sheet);
  const handle = engine.addBoundaryBlock(block);
  const entry: BoundaryBlockEntry = { ...block, handle };
  state.addBoundaryBlockEntry(entry);
  return entry;
}

export function removeBoundaryBlock(handle: string): void {
  store.getState().removeBoundaryBlockEntry(handle);
  engineHolder.current?.removeBoundaryBlock(handle);
}

export function setBoundaryBlockVisible(handle: string, visible: boolean): void {
  store.getState().setBoundaryBlockVisibility(handle, visible);
  engineHolder.current?.setBoundaryBlockVisibility(handle, visible);
}

export function patchBoundaryBlock(
  handle: string,
  patch: Partial<Omit<BoundaryBlockEntry, 'handle' | 'id'>>,
): void {
  const state = store.getState();
  state.patchBoundaryBlockEntry(handle, patch);
  const entry = store.getState().boundaryBlocks.find((block) => block.handle === handle);
  if (entry) engineHolder.current?.updateBoundaryBlock(handle, entry);
}

export function setBoundaryBlockDisplay(handle: string, display: BoundaryDisplayPatch): void {
  patchBoundaryBlock(handle, display);
}

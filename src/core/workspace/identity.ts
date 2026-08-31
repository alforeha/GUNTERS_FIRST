export const WORKSPACE_OBJECT_KINDS = [
  'surface',
  'dxf',
  'geotiff',
  'geotiffGroup',
  'pdfSheet',
  'pdfGroup',
  'pointCloud',
  'boundaryBlock',
] as const;

export type WorkspaceObjectKind = (typeof WORKSPACE_OBJECT_KINDS)[number];

export interface WorkspaceObjectId {
  kind: WorkspaceObjectKind;
  handle: string;
}

const KEY_SEPARATOR = ':';

export function createWorkspaceObjectId(kind: WorkspaceObjectKind, handle: string): WorkspaceObjectId {
  if (handle.length === 0) {
    throw new Error('workspace object handle must not be empty');
  }
  return { kind, handle };
}

export function workspaceObjectIdsEqual(
  a: WorkspaceObjectId | null | undefined,
  b: WorkspaceObjectId | null | undefined,
): boolean {
  if (!a || !b) return false;
  return a?.kind === b?.kind && a?.handle === b?.handle;
}

export function workspaceObjectIdKey(id: WorkspaceObjectId): string {
  return `${encodeURIComponent(id.kind)}${KEY_SEPARATOR}${encodeURIComponent(id.handle)}`;
}

export function parseWorkspaceObjectIdKey(key: string): WorkspaceObjectId {
  const separatorIndex = key.indexOf(KEY_SEPARATOR);
  if (separatorIndex < 0 || separatorIndex !== key.lastIndexOf(KEY_SEPARATOR)) {
    throw new Error('invalid workspace object key');
  }

  const kind = decodeURIComponent(key.slice(0, separatorIndex));
  const handle = decodeURIComponent(key.slice(separatorIndex + 1));
  if (!isWorkspaceObjectKind(kind)) {
    throw new Error(`unknown workspace object kind: ${kind}`);
  }
  return createWorkspaceObjectId(kind, handle);
}

export function isWorkspaceObjectKind(value: string): value is WorkspaceObjectKind {
  return WORKSPACE_OBJECT_KINDS.includes(value as WorkspaceObjectKind);
}

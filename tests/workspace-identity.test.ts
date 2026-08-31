import { describe, expect, it } from 'vitest';

import {
  WORKSPACE_OBJECT_KINDS,
  createWorkspaceObjectId,
  parseWorkspaceObjectIdKey,
  workspaceObjectIdKey,
  workspaceObjectIdsEqual,
  type WorkspaceObjectId,
  type WorkspaceObjectKind,
} from '../src/core/workspace/identity';

function kindLabel(kind: WorkspaceObjectKind): string {
  switch (kind) {
    case 'surface':
      return 'surface';
    case 'dxf':
      return 'dxf';
    case 'geotiff':
      return 'geotiff';
    case 'geotiffGroup':
      return 'geotiffGroup';
    case 'pdfSheet':
      return 'pdfSheet';
    case 'pdfGroup':
      return 'pdfGroup';
    case 'pointCloud':
      return 'pointCloud';
    case 'boundaryBlock':
      return 'boundaryBlock';
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

describe('workspace object identity', () => {
  it('same kind and same handle are equal', () => {
    expect(
      workspaceObjectIdsEqual(
        createWorkspaceObjectId('surface', 'shared-handle'),
        createWorkspaceObjectId('surface', 'shared-handle'),
      ),
    ).toBe(true);
  });

  it('different kind and same handle are not equal', () => {
    expect(
      workspaceObjectIdsEqual(
        createWorkspaceObjectId('surface', 'shared-handle'),
        createWorkspaceObjectId('dxf', 'shared-handle'),
      ),
    ).toBe(false);
  });

  it('same kind and different handle are not equal', () => {
    expect(
      workspaceObjectIdsEqual(
        createWorkspaceObjectId('surface', 'first-handle'),
        createWorkspaceObjectId('surface', 'second-handle'),
      ),
    ).toBe(false);
  });

  it('key round trip returns an identical id for every kind', () => {
    for (const kind of WORKSPACE_OBJECT_KINDS) {
      const id = createWorkspaceObjectId(kind, `${kindLabel(kind)}-handle`);
      expect(parseWorkspaceObjectIdKey(workspaceObjectIdKey(id))).toEqual(id);
    }
  });

  it('keys are distinct across kinds for the same handle', () => {
    const keys = WORKSPACE_OBJECT_KINDS.map((kind) =>
      workspaceObjectIdKey(createWorkspaceObjectId(kind, 'shared-handle')),
    );
    expect(new Set(keys).size).toBe(WORKSPACE_OBJECT_KINDS.length);
  });

  it('round trips a handle containing the separator', () => {
    const id = createWorkspaceObjectId('pdfSheet', 'sheet:with:separator');
    const key = workspaceObjectIdKey(id);
    expect(key).toBe('pdfSheet:sheet%3Awith%3Aseparator');
    expect(parseWorkspaceObjectIdKey(key)).toEqual(id);
  });

  it('rejects an empty handle', () => {
    expect(() => createWorkspaceObjectId('surface', '')).toThrow(/handle/);
    expect(() => parseWorkspaceObjectIdKey('surface:')).toThrow(/handle/);
  });

  it('handles null or undefined comparison without throwing', () => {
    const id = createWorkspaceObjectId('surface', 's1');
    expect(workspaceObjectIdsEqual(id, null)).toBe(false);
    expect(workspaceObjectIdsEqual(undefined, id)).toBe(false);
    expect(workspaceObjectIdsEqual(null, undefined)).toBe(false);
  });

  it('keeps object id shape minimal', () => {
    const id: WorkspaceObjectId = createWorkspaceObjectId('geotiff', 'g1');
    expect(Object.keys(id)).toEqual(['kind', 'handle']);
  });
});

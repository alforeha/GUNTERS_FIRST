import { describe, expect, it } from 'vitest';

import {
  getExportTargets,
  type ExportTargetWorkspace,
  type ExportableTarget,
  type NotExportableTarget,
} from '../src/core/workspace/exportTargets';
import { parseWorkspaceObjectIdKey, workspaceObjectIdKey, type WorkspaceObjectKind } from '../src/core/workspace/identity';
import type { BoundaryBlockTransform } from '../src/core/boundary/block';
import type { Boundary } from '../src/core/boundary/types';

const IDENTITY_TRANSFORM: BoundaryBlockTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotationDeg: 0,
  scale: 1,
};

function emptyWorkspace(): ExportTargetWorkspace {
  return {
    surfaces: [],
    dxfs: [],
    geotiffs: [],
    geotiffGroups: [],
    pdfSheets: [],
    pdfGroups: [],
    pointClouds: [],
    boundaryBlocks: [],
  };
}

function block(handle: string, name = handle, transform = IDENTITY_TRANSFORM) {
  return { handle, name, transform };
}

function object(handle: string, name = handle) {
  return { handle, name };
}

function group(id: string, label = id) {
  return { id, label };
}

function boundary(id: string, name = id): Boundary {
  return {
    id,
    name,
    pobSheetPx: { x: 0, y: 0 },
    courses: [],
    directionMode: 'bearing',
    labelMode: 'number-direction-distance',
    visible: true,
    colour: '#53c7c0',
    opacity: 1,
  };
}

function ids(entries: readonly (ExportableTarget | NotExportableTarget)[]) {
  return entries.map((entry) => entry.id);
}

function requiredId(entry: ExportableTarget | NotExportableTarget) {
  if (!entry.id) throw new Error(`missing id for ${entry.label}`);
  return entry.id;
}

describe('workspace export targets', () => {
  it('exports a workspace with one block', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      boundaryBlocks: [block('bb-1', 'North tract block')],
    });

    expect(result.exportable).toEqual([
      { id: { kind: 'boundaryBlock', handle: 'bb-1' }, label: 'North tract block' },
    ]);
    expect(result.notExportable).toEqual([]);
  });

  it('puts one object of every other kind in notExportable with the correct reason code', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      surfaces: [object('s1', 'Surface 1')],
      dxfs: [object('d1', 'Imported DXF')],
      geotiffs: [object('g1', 'GeoTIFF 1')],
      geotiffGroups: [group('gg1', 'GeoTIFF Group 1')],
      pdfSheets: [{ handle: 'ps1', label: 'Sheet 1' }],
      pdfGroups: [group('pg1', 'PDF Group 1')],
      pointClouds: [object('pc1', 'Point Cloud 1')],
    });

    expect(result.exportable).toEqual([]);
    expect(
      result.notExportable.map((entry) => ({
        kind: requiredId(entry).kind,
        handle: requiredId(entry).handle,
        code: entry.reason.code,
      })),
    ).toEqual([
      { kind: 'surface', handle: 's1', code: 'unsupported-for-format' },
      { kind: 'pointCloud', handle: 'pc1', code: 'unsupported-for-format' },
      { kind: 'geotiff', handle: 'g1', code: 'unsupported-for-format' },
      { kind: 'geotiffGroup', handle: 'gg1', code: 'unsupported-for-format' },
      { kind: 'pdfSheet', handle: 'ps1', code: 'unsupported-for-format' },
      { kind: 'pdfGroup', handle: 'pg1', code: 'unsupported-for-format' },
      { kind: 'dxf', handle: 'd1', code: 'imported-dataset' },
    ]);
  });

  it('includes a page-attached boundary with requires-block and no id', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      pdfSheets: [{ handle: 'ps1', label: 'Sheet A', boundaries: [boundary('b1', 'Lot 12')] }],
    });

    expect(result.notExportable).toContainEqual({
      label: 'Sheet A - Lot 12 1',
      reason: {
        code: 'requires-block',
        message: 'Create a block from this boundary to export it to DXF.',
      },
    });
    expect(result.notExportable.find((entry) => entry.reason.code === 'requires-block')?.id).toBeUndefined();
  });

  it('labels two boundaries on one sheet distinctly', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      pdfSheets: [
        {
          handle: 'ps1',
          label: 'Sheet A',
          boundaries: [boundary('b1', 'Lot'), boundary('b2', 'Lot')],
        },
      ],
    });

    const boundaryLabels = result.notExportable
      .filter((entry) => entry.reason.code === 'requires-block')
      .map((entry) => entry.label);
    expect(boundaryLabels).toEqual(['Sheet A - Lot 1', 'Sheet A - Lot 2']);
    expect(new Set(boundaryLabels).size).toBe(2);
  });

  it('sorts a mixed workspace into the right list with nothing lost or duplicated', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      surfaces: [object('s1'), object('s2')],
      dxfs: [object('d1')],
      pdfSheets: [
        { handle: 'ps1', label: 'Sheet 1', boundaries: [boundary('b1', 'Boundary')] },
        { handle: 'ps2', label: 'Sheet 2' },
      ],
      pointClouds: [object('pc1')],
      boundaryBlocks: [block('bb-1'), block('bb-2')],
    });

    expect(result.exportable.map((entry) => entry.id.handle)).toEqual(['bb-1', 'bb-2']);
    expect(result.notExportable).toHaveLength(7);
    expect(ids([...result.exportable, ...result.notExportable]).filter(Boolean)).toHaveLength(8);
    expect(new Set(ids([...result.exportable, ...result.notExportable]).filter(Boolean).map((id) => workspaceObjectIdKey(id!))).size).toBe(8);
  });

  it('returns empty lists for an empty workspace', () => {
    expect(getExportTargets('dxf', emptyWorkspace())).toEqual({
      format: 'dxf',
      exportable: [],
      notExportable: [],
    });
  });

  it('keeps a scaled block exportable with an advisory', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      boundaryBlocks: [
        block('bb-1', 'Scaled block', {
          translation: { x: 0, y: 0, z: 0 },
          rotationDeg: 0,
          scale: 1.25,
        }),
      ],
    });

    expect(result.exportable).toEqual([
      {
        id: { kind: 'boundaryBlock', handle: 'bb-1' },
        label: 'Scaled block',
        advisory: {
          code: 'scaled-block',
          message: 'This block has a non-1 scale transform.',
        },
      },
    ]);
    expect(result.notExportable).toEqual([]);
  });

  it('omits the advisory for an unscaled block', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      boundaryBlocks: [block('bb-1', 'Unscaled block')],
    });

    expect(result.exportable[0]?.advisory).toBeUndefined();
  });

  it('round trips every returned id through the identity key', () => {
    const result = getExportTargets('dxf', {
      ...emptyWorkspace(),
      surfaces: [object('s:1')],
      dxfs: [object('d:1')],
      geotiffs: [object('g:1')],
      geotiffGroups: [group('gg:1')],
      pdfSheets: [{ handle: 'ps:1', label: 'Sheet 1' }],
      pdfGroups: [group('pg:1')],
      pointClouds: [object('pc:1')],
      boundaryBlocks: [block('bb:1')],
    });

    for (const entry of [...result.exportable, ...result.notExportable]) {
      if (!entry.id) continue;
      expect(parseWorkspaceObjectIdKey(workspaceObjectIdKey(entry.id))).toEqual(entry.id);
    }
  });
});

function compileTimeKindCoverage(kind: WorkspaceObjectKind): string {
  switch (kind) {
    case 'surface':
    case 'dxf':
    case 'geotiff':
    case 'geotiffGroup':
    case 'pdfSheet':
    case 'pdfGroup':
    case 'pointCloud':
    case 'boundaryBlock':
      return kind;
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

void compileTimeKindCoverage;

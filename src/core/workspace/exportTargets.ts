import { hasBoundaryBlockScale, type BoundaryBlockTransform } from '../boundary/block';
import type { Boundary } from '../boundary/types';
import {
  WORKSPACE_OBJECT_KINDS,
  createWorkspaceObjectId,
  type WorkspaceObjectId,
  type WorkspaceObjectKind,
} from './identity';

export type ExportFormat = 'dxf';

export type ExportTargetReasonCode = 'unsupported-for-format' | 'requires-block' | 'imported-dataset';

export type ExportTargetAdvisoryCode = 'scaled-block';

export interface ExportTargetReason {
  code: ExportTargetReasonCode;
  message: string;
}

export interface ExportTargetAdvisory {
  code: ExportTargetAdvisoryCode;
  message: string;
}

export interface ExportableTarget {
  id: WorkspaceObjectId;
  label: string;
  advisory?: ExportTargetAdvisory;
}

export interface NotExportableTarget {
  id?: WorkspaceObjectId;
  label: string;
  reason: ExportTargetReason;
}

export interface ExportTargetsAnswer {
  format: ExportFormat;
  exportable: ExportableTarget[];
  notExportable: NotExportableTarget[];
}

export interface ExportTargetObject {
  handle: string;
  name: string;
}

export interface ExportTargetGroup {
  id: string;
  label: string;
}

export interface ExportTargetBoundaryBlock {
  handle: string;
  name: string;
  transform: BoundaryBlockTransform;
}

export interface ExportTargetPdfSheet {
  handle: string;
  label: string;
  boundaries?: readonly Boundary[];
}

export interface ExportTargetWorkspace {
  surfaces: readonly ExportTargetObject[];
  dxfs: readonly ExportTargetObject[];
  geotiffs: readonly ExportTargetObject[];
  geotiffGroups: readonly ExportTargetGroup[];
  pdfSheets: readonly ExportTargetPdfSheet[];
  pdfGroups: readonly ExportTargetGroup[];
  pointClouds: readonly ExportTargetObject[];
  boundaryBlocks: readonly ExportTargetBoundaryBlock[];
}

type DxfClassification = 'exportable' | ExportTargetReasonCode;

const DXF_CLASSIFICATION = {
  surface: 'unsupported-for-format',
  dxf: 'imported-dataset',
  geotiff: 'unsupported-for-format',
  geotiffGroup: 'unsupported-for-format',
  pdfSheet: 'unsupported-for-format',
  pdfGroup: 'unsupported-for-format',
  pointCloud: 'unsupported-for-format',
  boundaryBlock: 'exportable',
} satisfies Record<WorkspaceObjectKind, DxfClassification>;

export function getExportTargets(format: ExportFormat, workspace: ExportTargetWorkspace): ExportTargetsAnswer {
  switch (format) {
    case 'dxf':
      return getDxfExportTargets(workspace);
    default: {
      const exhaustive: never = format;
      return exhaustive;
    }
  }
}

function getDxfExportTargets(workspace: ExportTargetWorkspace): ExportTargetsAnswer {
  const exportable: ExportableTarget[] = workspace.boundaryBlocks.map((block) => {
    const entry: ExportableTarget = {
      id: createWorkspaceObjectId('boundaryBlock', block.handle),
      label: block.name,
    };
    if (hasBoundaryBlockScale(block.transform)) {
      entry.advisory = {
        code: 'scaled-block',
        message: 'This block has a non-1 scale transform.',
      };
    }
    return entry;
  });

  const notExportable: NotExportableTarget[] = [
    ...workspace.surfaces.map((entry) => notExportableObject('surface', entry.handle, entry.name)),
    ...workspace.pointClouds.map((entry) => notExportableObject('pointCloud', entry.handle, entry.name)),
    ...workspace.geotiffs.map((entry) => notExportableObject('geotiff', entry.handle, entry.name)),
    ...workspace.geotiffGroups.map((entry) => notExportableObject('geotiffGroup', entry.id, entry.label)),
    ...workspace.pdfSheets.map((entry) => notExportableObject('pdfSheet', entry.handle, entry.label)),
    ...workspace.pdfGroups.map((entry) => notExportableObject('pdfGroup', entry.id, entry.label)),
    ...workspace.dxfs.map((entry) => notExportableObject('dxf', entry.handle, entry.name)),
    ...workspace.pdfSheets.flatMap((sheet) =>
      (sheet.boundaries ?? []).map((boundary, index) => notExportableBoundary(sheet.label, boundary, index)),
    ),
  ];

  assertEveryWorkspaceKindClassified();
  return { format: 'dxf', exportable, notExportable };
}

function notExportableObject(kind: Exclude<WorkspaceObjectKind, 'boundaryBlock'>, handle: string, label: string) {
  return {
    id: createWorkspaceObjectId(kind, handle),
    label,
    reason: reasonForDxf(kind),
  };
}

function notExportableBoundary(sheetLabel: string, boundary: Boundary, index: number): NotExportableTarget {
  return {
    label: `${sheetLabel} - ${boundary.name} ${index + 1}`,
    reason: {
      code: 'requires-block',
      message: 'Create a block from this boundary to export it to DXF.',
    },
  };
}

function reasonForDxf(kind: Exclude<WorkspaceObjectKind, 'boundaryBlock'>): ExportTargetReason {
  const classification = classifyDxfKind(kind);
  switch (classification) {
    case 'unsupported-for-format':
      return {
        code: classification,
        message: 'This workspace object is not supported for DXF export.',
      };
    case 'imported-dataset':
      return {
        code: classification,
        message: 'Imported DXF datasets are not written by this DXF export.',
      };
    case 'requires-block':
    case 'exportable':
      throw new Error(`unexpected DXF classification for ${kind}: ${classification}`);
    default: {
      const exhaustive: never = classification;
      return exhaustive;
    }
  }
}

function classifyDxfKind(kind: WorkspaceObjectKind): DxfClassification {
  switch (kind) {
    case 'surface':
    case 'dxf':
    case 'geotiff':
    case 'geotiffGroup':
    case 'pdfSheet':
    case 'pdfGroup':
    case 'pointCloud':
    case 'boundaryBlock':
      return DXF_CLASSIFICATION[kind];
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function assertEveryWorkspaceKindClassified(): void {
  for (const kind of WORKSPACE_OBJECT_KINDS) {
    classifyDxfKind(kind);
  }
}

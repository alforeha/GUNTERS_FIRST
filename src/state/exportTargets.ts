import type {
  BoundaryBlockEntry,
  DxfEntry,
  GeotiffEntry,
  GeotiffGroup,
  PdfGroupEntry,
  PdfSheetEntry,
  PointCloudEntry,
  SurfaceEntry,
} from './store';
import type { ExportTargetWorkspace } from '../core/workspace/exportTargets';

export interface ExportTargetsStateSnapshot {
  surfaces: readonly SurfaceEntry[];
  dxfs: readonly DxfEntry[];
  geotiffs: readonly GeotiffEntry[];
  geotiffGroups: readonly GeotiffGroup[];
  pdfSheets: readonly PdfSheetEntry[];
  pdfGroups: readonly PdfGroupEntry[];
  pointClouds: readonly PointCloudEntry[];
  boundaryBlocks: readonly BoundaryBlockEntry[];
}

export function gatherExportTargetWorkspace(state: ExportTargetsStateSnapshot): ExportTargetWorkspace {
  return {
    surfaces: state.surfaces,
    dxfs: state.dxfs,
    geotiffs: state.geotiffs,
    geotiffGroups: state.geotiffGroups.map((group) => ({ id: group.id, label: group.name })),
    pdfSheets: state.pdfSheets,
    pdfGroups: state.pdfGroups,
    pointClouds: state.pointClouds,
    boundaryBlocks: state.boundaryBlocks,
  };
}

import { northAzimuthFromCanonical } from './direction';
import { validateBoundaryTie, validateSheetPoint } from './model';
import { azimuthToDelta } from './solve';
import type { BoundaryCourseLayer, BoundarySheetPoint, BoundaryTie } from './types';

export interface SolvedBoundaryTie {
  layer: Extract<BoundaryCourseLayer, 'REFERENCE'>;
  pobPoint: BoundarySheetPoint;
  monumentPoint: BoundarySheetPoint;
}

export function solveBoundaryTie(worldPob: BoundarySheetPoint, tie?: BoundaryTie): SolvedBoundaryTie | null {
  validateSheetPoint(worldPob);
  if (!tie) return null;
  validateBoundaryTie(tie);

  const { dEast, dNorth } = azimuthToDelta(northAzimuthFromCanonical(tie.direction), tie.distance);
  const monumentEast = worldPob.x - dEast;
  const monumentNorth = worldPob.y - dNorth;

  return {
    layer: 'REFERENCE',
    pobPoint: worldPob,
    monumentPoint: { x: monumentEast, y: monumentNorth },
  };
}

import { formatBearing, formatNorthAzimuth } from './direction';
import { formatBoundaryDistance } from './model';
import type { BoundaryCourseLabelMode, BoundaryDirectionMode } from './types';

export const BOUNDARY_LABEL_SEPARATOR = '  ';

export function deriveBoundaryCourseLabel(
  labelMode: BoundaryCourseLabelMode,
  directionMode: BoundaryDirectionMode,
  courseNumber: number,
  canonicalDirection: number,
  distance: number,
  distanceDecimalPlaces: number,
): string {
  const number = `L${courseNumber}`;
  const direction = directionMode === 'bearing'
    ? formatBearing(canonicalDirection)
    : formatNorthAzimuth(canonicalDirection);
  const formattedDistance = formatBoundaryDistance(distance, distanceDecimalPlaces);

  switch (labelMode) {
    case 'number':
      return number;
    case 'direction':
      return direction;
    case 'distance':
      return formattedDistance;
    case 'direction-distance':
      return [direction, formattedDistance].join(BOUNDARY_LABEL_SEPARATOR);
    case 'number-direction-distance':
      return [number, direction, formattedDistance].join(BOUNDARY_LABEL_SEPARATOR);
    case 'none':
      return '';
  }
}

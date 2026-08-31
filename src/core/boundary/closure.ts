import type { SolvedBoundary } from './solve';
import type { BoundaryCourse, BoundarySheetPoint } from './types';

export interface BoundaryClosure {
  dEast: number | null;
  dNorth: number | null;
  distance: number | null;
  direction: number | null;
  boundaryLength: number | null;
  totalLength: number | null;
  ratio: number | null;
}

export function computeBoundaryClosure(
  pob: BoundarySheetPoint,
  courses: readonly BoundaryCourse[],
  solved: SolvedBoundary,
): BoundaryClosure {
  validatePoint(pob, 'POB');
  validateSolvedBoundary(solved);
  validateCourses(courses);

  if (courses.length === 0) {
    return {
      dEast: null,
      dNorth: null,
      distance: null,
      direction: null,
      boundaryLength: null,
      totalLength: null,
      ratio: null,
    };
  }

  if (solved.points.length !== courses.length + 1) {
    throw new Error('solved boundary point count must match courses');
  }

  const lastPoint = solved.points[solved.points.length - 1]!;
  const dEast = pob.x - lastPoint.x;
  const dNorth = pob.y - lastPoint.y;
  const distance = Math.hypot(dEast, dNorth);
  const boundaryLength = sumCourseDistances(courses, 'BOUNDARY');
  const totalLength = sumCourseDistances(courses);
  const direction = distance === 0 ? null : normalizeDegrees((Math.atan2(dEast, dNorth) * 180) / Math.PI);
  const ratio = distance === 0 || boundaryLength === 0 ? null : boundaryLength / distance;

  return {
    dEast,
    dNorth,
    distance,
    direction,
    boundaryLength,
    totalLength,
    ratio,
  };
}

function sumCourseDistances(courses: readonly BoundaryCourse[], layer?: BoundaryCourse['layer']): number {
  let length = 0;
  for (const course of courses) {
    if (layer === undefined || course.layer === layer) {
      length += course.distance;
    }
  }
  return length;
}

function normalizeDegrees(degrees: number): number {
  const normalized = degrees < 0 ? degrees + 360 : degrees;
  return normalized === 360 ? 0 : normalized;
}

function validateCourses(courses: readonly BoundaryCourse[]): void {
  for (const course of courses) {
    if (!Number.isFinite(course.direction)) {
      throw new Error('boundary course direction must be finite');
    }
    if (!Number.isFinite(course.distance) || course.distance < 0) {
      throw new Error('boundary course distance must be finite and nonnegative');
    }
    if (course.layer !== 'BOUNDARY' && course.layer !== 'REFERENCE') {
      throw new Error('boundary course layer must be BOUNDARY or REFERENCE');
    }
  }
}

function validateSolvedBoundary(solved: SolvedBoundary): void {
  for (const point of solved.points) {
    validatePoint(point, 'solved boundary point');
  }
  for (const segment of solved.segments) {
    validatePoint(segment.startPoint, 'solved boundary segment start point');
    validatePoint(segment.endPoint, 'solved boundary segment end point');
  }
  for (const endpoint of solved.courseEndpoints) {
    validatePoint(endpoint.startPoint, 'solved boundary course start point');
    validatePoint(endpoint.endPoint, 'solved boundary course end point');
  }
}

function validatePoint(point: BoundarySheetPoint, label: string): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error(`${label} coordinates must be finite`);
  }
}

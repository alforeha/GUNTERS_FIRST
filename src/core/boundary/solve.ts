import { northAzimuthFromCanonical } from './direction';
import type { BoundaryCourse, BoundaryCourseId, BoundaryCourseLayer, BoundarySheetPoint } from './types';

export type SolvedBoundaryPoint = BoundarySheetPoint;

export interface SolvedBoundarySegment {
  courseId: BoundaryCourseId;
  layer: BoundaryCourseLayer;
  startPoint: SolvedBoundaryPoint;
  endPoint: SolvedBoundaryPoint;
}

export interface SolvedBoundaryCourseEndpoint {
  courseId: BoundaryCourseId;
  startPoint: SolvedBoundaryPoint;
  endPoint: SolvedBoundaryPoint;
}

export interface SolvedBoundary {
  points: SolvedBoundaryPoint[];
  segments: SolvedBoundarySegment[];
  courseEndpoints: SolvedBoundaryCourseEndpoint[];
}

const DEGREES_TO_RADIANS = Math.PI / 180;

// Cardinal courses intentionally use Math.sin and Math.cos directly. JavaScript
// floating point trig leaves real radian conversion artifacts, such as
// Math.sin(Math.PI) being about 1.2246467991473532e-16 instead of zero.
// The solve path does not snap or clamp those values.
export function azimuthToDelta(azimuthDeg: number, distance: number): { dEast: number; dNorth: number } {
  const radians = azimuthDeg * DEGREES_TO_RADIANS;
  const dEast = distance * Math.sin(radians);
  const dNorth = distance * Math.cos(radians);
  return { dEast, dNorth };
}

export function solveBoundaryCourses(worldPob: BoundarySheetPoint, courses: readonly BoundaryCourse[]): SolvedBoundary {
  validatePoint(worldPob);

  const points: SolvedBoundaryPoint[] = [{ x: worldPob.x, y: worldPob.y }];
  const segments: SolvedBoundarySegment[] = [];
  const courseEndpoints: SolvedBoundaryCourseEndpoint[] = [];

  let current = points[0]!;

  for (const course of courses) {
    validateCourse(course);

    const { dEast, dNorth } = azimuthToDelta(northAzimuthFromCanonical(course.direction), course.distance);
    const next = {
      x: current.x + dEast,
      y: current.y + dNorth,
    };

    points.push(next);
    segments.push({
      courseId: course.id,
      layer: course.layer,
      startPoint: current,
      endPoint: next,
    });
    courseEndpoints.push({
      courseId: course.id,
      startPoint: current,
      endPoint: next,
    });

    current = next;
  }

  return { points, segments, courseEndpoints };
}

function validatePoint(point: BoundarySheetPoint): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error('world POB coordinates must be finite');
  }
}

function validateCourse(course: BoundaryCourse): void {
  northAzimuthFromCanonical(course.direction);
  if (!Number.isFinite(course.distance) || course.distance <= 0) {
    throw new Error('boundary distance must be finite and greater than zero');
  }
  if (course.layer !== 'BOUNDARY' && course.layer !== 'REFERENCE') {
    throw new Error('boundary course layer must be BOUNDARY or REFERENCE');
  }
}

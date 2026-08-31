import { northAzimuthFromCanonical } from './direction';
import type {
  Boundary,
  BoundaryCourse,
  BoundaryCourseId,
  BoundaryCourseLabelMode,
  BoundaryCourseLayer,
  BoundaryDirectionMode,
  BoundaryId,
  BoundaryMonument,
  BoundarySheetPoint,
  BoundaryTie,
} from './types';

// Distances are stored as Float64 JavaScript numbers and never rounded on input.
// Formatted distance text is display only; it is not the storage path and must
// not be parsed back as a round-trip source.

export const DEFAULT_BOUNDARY_COLOUR = '#e84f8a';
export const DEFAULT_BOUNDARY_OPACITY = 1;
export const DEFAULT_BOUNDARY_DIRECTION_MODE: BoundaryDirectionMode = 'bearing';
export const DEFAULT_BOUNDARY_LABEL_MODE: BoundaryCourseLabelMode = 'direction-distance';

let boundaryCounter = 0;
let courseCounter = 0;

export interface CreateBoundaryOptions {
  pobMonument?: BoundaryMonument;
  tie?: BoundaryTie;
  directionMode?: BoundaryDirectionMode;
  labelMode?: BoundaryCourseLabelMode;
  visible?: boolean;
  colour?: string;
  opacity?: number;
}

export interface CreateCourseOptions {
  id?: BoundaryCourseId;
  monument?: BoundaryMonument;
}

export function createBoundary(
  pobSheetPx: BoundarySheetPoint,
  name: string,
  options: CreateBoundaryOptions = {},
): Boundary {
  const boundary: Boundary = {
    id: createBoundaryId(),
    name,
    pobSheetPx,
    ...(options.pobMonument ? { pobMonument: options.pobMonument } : {}),
    ...(options.tie ? { tie: options.tie } : {}),
    courses: [],
    directionMode: options.directionMode ?? DEFAULT_BOUNDARY_DIRECTION_MODE,
    labelMode: options.labelMode ?? DEFAULT_BOUNDARY_LABEL_MODE,
    visible: options.visible ?? true,
    colour: options.colour ?? DEFAULT_BOUNDARY_COLOUR,
    opacity: options.opacity ?? DEFAULT_BOUNDARY_OPACITY,
  };
  validateBoundary(boundary);
  return boundary;
}

export function createBoundaryCourse(
  direction: number,
  distance: number,
  layer: BoundaryCourseLayer,
  options: CreateCourseOptions = {},
): BoundaryCourse {
  const course: BoundaryCourse = {
    id: options.id ?? createBoundaryCourseId(),
    direction,
    distance,
    layer,
    ...(options.monument ? { monument: options.monument } : {}),
  };
  validateBoundaryCourse(course);
  return course;
}

export function createBoundaryTie(monument: BoundaryMonument, direction: number, distance: number): BoundaryTie {
  const tie = { monument, direction, distance };
  validateBoundaryTie(tie);
  return tie;
}

export function validateBoundary(boundary: Boundary): void {
  validateSheetPoint(boundary.pobSheetPx);
  if (boundary.tie) validateBoundaryTie(boundary.tie);
  for (const course of boundary.courses as unknown[]) {
    if (isTieStoredAsCourse(course)) {
      throw new Error('boundary tie must not be stored in courses');
    }
    validateBoundaryCourse(course as BoundaryCourse);
  }
}

export function validateBoundaryCourse(course: BoundaryCourse): void {
  validateDirection(course.direction);
  validateDistance(course.distance);
  validateCourseLayer(course.layer);
}

export function validateBoundaryTie(tie: BoundaryTie): void {
  const maybeLayer = (tie as BoundaryTie & { layer?: unknown }).layer;
  if (maybeLayer !== undefined) {
    throw new Error('boundary tie layer is fixed to REFERENCE');
  }
  validateDirection(tie.direction);
  validateDistance(tie.distance);
}

export function addBoundaryCourse(boundary: Boundary, course: BoundaryCourse): Boundary {
  validateBoundaryCourse(course);
  const next = { ...boundary, courses: [...boundary.courses, course] };
  validateBoundary(next);
  return next;
}

export function editBoundaryCourse(
  boundary: Boundary,
  courseId: BoundaryCourseId,
  patch: Partial<Omit<BoundaryCourse, 'id'>>,
): Boundary {
  const courses = boundary.courses.map((course) => {
    if (course.id !== courseId) return course;
    const next = { ...course, ...patch };
    validateBoundaryCourse(next);
    return next;
  });
  const next = { ...boundary, courses };
  validateBoundary(next);
  return next;
}

export function removeBoundaryCourse(boundary: Boundary, courseId: BoundaryCourseId): Boundary {
  const next = { ...boundary, courses: boundary.courses.filter((course) => course.id !== courseId) };
  validateBoundary(next);
  return next;
}

export function setBoundaryDirectionMode(boundary: Boundary, directionMode: BoundaryDirectionMode): Boundary {
  const next = { ...boundary, directionMode };
  validateBoundary(next);
  return next;
}

export function boundaryCourseNumber(boundary: Boundary, courseId: BoundaryCourseId): number | null {
  const index = boundary.courses.findIndex((course) => course.id === courseId);
  return index === -1 ? null : index + 1;
}

export function formatBoundaryDistance(distance: number, decimalPlaces = 2): string {
  validateDistance(distance);
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0) {
    throw new Error('distance display precision must be a nonnegative integer');
  }
  return distance.toFixed(decimalPlaces);
}

export function validateDirection(direction: number): void {
  if (!Number.isFinite(direction) || direction < 0 || direction >= 360) {
    throw new Error('canonical north azimuth must be in the range 0 <= A < 360');
  }
  northAzimuthFromCanonical(direction);
}

export function validateDistance(distance: number): void {
  if (!Number.isFinite(distance) || distance <= 0) {
    throw new Error('boundary distance must be finite and greater than zero');
  }
}

export function validateCourseLayer(layer: BoundaryCourseLayer): void {
  if (layer !== 'BOUNDARY' && layer !== 'REFERENCE') {
    throw new Error('boundary course layer must be BOUNDARY or REFERENCE');
  }
}

export function validateSheetPoint(point: BoundarySheetPoint): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error('boundary POB sheet pixel coordinates must be finite');
  }
}

function createBoundaryId(): BoundaryId {
  return createStableId('boundary', ++boundaryCounter);
}

function createBoundaryCourseId(): BoundaryCourseId {
  return createStableId('boundary-course', ++courseCounter);
}

function createStableId(prefix: string, counter: number): string {
  const cryptoProvider = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return cryptoProvider?.randomUUID ? `${prefix}-${cryptoProvider.randomUUID()}` : `${prefix}-${Date.now()}-${counter}`;
}

function isTieStoredAsCourse(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    'monument' in record &&
    'direction' in record &&
    'distance' in record &&
    !('id' in record) &&
    !('layer' in record)
  );
}

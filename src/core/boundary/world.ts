import { computeBoundaryClosure, type BoundaryClosure } from './closure';
import { solveBoundaryCourses, type SolvedBoundary, type SolvedBoundaryPoint } from './solve';
import { solveBoundaryTie, type SolvedBoundaryTie } from './tie';
import type { Boundary, BoundarySheetPoint } from './types';
import { sheetToWorld, type PdfSheetTransformInput, type PdfTransformOrigin, type PdfTransformPoint3 } from '../pdf/transform';

export type WorldBoundaryPoint = PdfTransformPoint3;

export interface WorldBoundarySegment {
  courseId: string;
  layer: 'BOUNDARY' | 'REFERENCE';
  startPoint: WorldBoundaryPoint;
  endPoint: WorldBoundaryPoint;
}

export interface WorldBoundaryCourseEndpoint {
  courseId: string;
  startPoint: WorldBoundaryPoint;
  endPoint: WorldBoundaryPoint;
}

export interface WorldSolvedBoundary {
  points: WorldBoundaryPoint[];
  segments: WorldBoundarySegment[];
  courseEndpoints: WorldBoundaryCourseEndpoint[];
}

export interface WorldSolvedBoundaryTie {
  layer: 'REFERENCE';
  pobPoint: WorldBoundaryPoint;
  monumentPoint: WorldBoundaryPoint;
}

export interface BoundaryRecordFrame {
  pob: BoundarySheetPoint;
  solved: SolvedBoundary;
  tie: SolvedBoundaryTie | null;
  closure: BoundaryClosure;
}

export interface BoundaryWorldFrame {
  pob: WorldBoundaryPoint;
  rotationDeg: number;
  solved: WorldSolvedBoundary;
  tie: WorldSolvedBoundaryTie | null;
}

export interface SolvedBoundaryWorldGeometry {
  recordFrame: BoundaryRecordFrame;
  worldFrame: BoundaryWorldFrame;
}

const RECORD_POB: BoundarySheetPoint = { x: 0, y: 0 };
const DEGREES_TO_RADIANS = Math.PI / 180;

export function solveBoundaryWorldGeometry(
  boundary: Boundary,
  sheet: PdfSheetTransformInput,
  origin?: PdfTransformOrigin,
): SolvedBoundaryWorldGeometry {
  const worldPob = sheetToWorld(sheet, boundary.pobSheetPx, origin);
  const rotationDeg = pageRotationDeg(sheet);
  const rotationRad = rotationDeg * DEGREES_TO_RADIANS;
  const recordSolved = solveBoundaryCourses(RECORD_POB, boundary.courses);
  const recordTie = solveBoundaryTie(RECORD_POB, boundary.tie);
  const closure = computeBoundaryClosure(RECORD_POB, boundary.courses, recordSolved);

  return {
    recordFrame: {
      pob: RECORD_POB,
      solved: recordSolved,
      tie: recordTie,
      closure,
    },
    worldFrame: {
      pob: worldPob,
      rotationDeg,
      solved: rotateSolvedBoundary(recordSolved, rotationRad, worldPob),
      tie: recordTie ? rotateSolvedTie(recordTie, rotationRad, worldPob) : null,
    },
  };
}

function pageRotationDeg(sheet: PdfSheetTransformInput): number {
  return (sheet.placement?.anchorRotationDeg ?? 0) + (sheet.orientation ?? 0);
}

function rotateSolvedBoundary(
  solved: SolvedBoundary,
  rotationRad: number,
  worldPob: PdfTransformPoint3,
): WorldSolvedBoundary {
  return {
    points: solved.points.map((point) => rotateRecordPoint(point, rotationRad, worldPob)),
    segments: solved.segments.map((segment) => ({
      courseId: segment.courseId,
      layer: segment.layer,
      startPoint: rotateRecordPoint(segment.startPoint, rotationRad, worldPob),
      endPoint: rotateRecordPoint(segment.endPoint, rotationRad, worldPob),
    })),
    courseEndpoints: solved.courseEndpoints.map((endpoint) => ({
      courseId: endpoint.courseId,
      startPoint: rotateRecordPoint(endpoint.startPoint, rotationRad, worldPob),
      endPoint: rotateRecordPoint(endpoint.endPoint, rotationRad, worldPob),
    })),
  };
}

function rotateSolvedTie(
  tie: SolvedBoundaryTie,
  rotationRad: number,
  worldPob: PdfTransformPoint3,
): WorldSolvedBoundaryTie {
  return {
    layer: tie.layer,
    pobPoint: rotateRecordPoint(tie.pobPoint, rotationRad, worldPob),
    monumentPoint: rotateRecordPoint(tie.monumentPoint, rotationRad, worldPob),
  };
}

function rotateRecordPoint(
  point: SolvedBoundaryPoint,
  rotationRad: number,
  worldPob: PdfTransformPoint3,
): WorldBoundaryPoint {
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);
  return {
    x: worldPob.x + point.x * cos - point.y * sin,
    y: worldPob.y + point.x * sin + point.y * cos,
    z: worldPob.z,
  };
}

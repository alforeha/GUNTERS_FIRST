import { computeBoundaryClosure, type BoundaryClosure } from './closure';
import { deriveBoundaryCourseLabel } from './labels';
import { solveBoundaryCourses, type SolvedBoundary, type SolvedBoundaryPoint } from './solve';
import { solveBoundaryTie, type SolvedBoundaryTie } from './tie';
import type { Boundary, BoundarySheetPoint } from './types';
import {
  sheetToWorld,
  worldToSheet,
  type PdfSheetTransformInput,
  type PdfTransformOrigin,
  type PdfTransformPoint3,
} from '../pdf/transform';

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

export interface SheetBoundarySegment {
  courseId: string;
  layer: 'BOUNDARY' | 'REFERENCE';
  startPoint: BoundarySheetPoint;
  endPoint: BoundarySheetPoint;
}

export interface SheetBoundaryCourseEndpoint {
  courseId: string;
  startPoint: BoundarySheetPoint;
  endPoint: BoundarySheetPoint;
}

export interface SheetSolvedBoundary {
  points: BoundarySheetPoint[];
  segments: SheetBoundarySegment[];
  courseEndpoints: SheetBoundaryCourseEndpoint[];
}

export interface SheetSolvedBoundaryTie {
  layer: 'REFERENCE';
  pobPoint: BoundarySheetPoint;
  monumentPoint: BoundarySheetPoint;
}

export interface SheetBoundaryLabel {
  text: string;
  segmentIndex: number;
}

export interface SolvedBoundarySheetGeometry {
  pob: BoundarySheetPoint;
  solved: SheetSolvedBoundary;
  tie: SheetSolvedBoundaryTie | null;
  labels: SheetBoundaryLabel[];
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

export function solveBoundarySheetGeometry(
  boundary: Boundary,
  sheet: PdfSheetTransformInput,
  origin?: PdfTransformOrigin,
): SolvedBoundarySheetGeometry {
  const solved = solveBoundaryWorldGeometry(boundary, sheet, origin);
  return {
    pob: worldToSheet(sheet, solved.worldFrame.pob, origin),
    solved: {
      points: solved.worldFrame.solved.points.map((point) => worldToSheet(sheet, point, origin)),
      segments: solved.worldFrame.solved.segments.map((segment) => ({
        courseId: segment.courseId,
        layer: segment.layer,
        startPoint: worldToSheet(sheet, segment.startPoint, origin),
        endPoint: worldToSheet(sheet, segment.endPoint, origin),
      })),
      courseEndpoints: solved.worldFrame.solved.courseEndpoints.map((endpoint) => ({
        courseId: endpoint.courseId,
        startPoint: worldToSheet(sheet, endpoint.startPoint, origin),
        endPoint: worldToSheet(sheet, endpoint.endPoint, origin),
      })),
    },
    tie: solved.worldFrame.tie
      ? {
          layer: solved.worldFrame.tie.layer,
          pobPoint: worldToSheet(sheet, solved.worldFrame.tie.pobPoint, origin),
          monumentPoint: worldToSheet(sheet, solved.worldFrame.tie.monumentPoint, origin),
        }
      : null,
    labels: boundary.labelMode === 'none'
      ? []
      : boundary.courses.map((course, index) => ({
          text: deriveBoundaryCourseLabel(
            boundary.labelMode,
            boundary.directionMode,
            index + 1,
            course.direction,
            course.distance,
            2,
          ),
          segmentIndex: index,
        })),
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

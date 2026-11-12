import { createBoundaryBlock, type BoundaryBlock, type BoundaryBlockId, type BoundaryBlockPoint } from './block';
import { BOUNDARY_LABEL_SEPARATOR } from './labels';
import type { Boundary } from './types';
import { solveBoundaryWorldGeometry, type WorldBoundaryPoint } from './world';
import type { PdfSheetTransformInput } from '../pdf/transform';

export interface CreateBoundaryBlockOptions {
  id?: BoundaryBlockId;
}

export const BOUNDARY_BLOCK_LABEL_SEPARATOR = BOUNDARY_LABEL_SEPARATOR;

let blockCounter = 0;

export function createBlock(
  boundary: Boundary,
  sheet: PdfSheetTransformInput,
  options: CreateBoundaryBlockOptions = {},
): BoundaryBlock {
  const solved = solveBoundaryWorldGeometry(boundary, sheet);
  const points = solved.worldFrame.tie
    ? [...solved.worldFrame.solved.points.map(flattenWorldPoint), flattenWorldPoint(solved.worldFrame.tie.monumentPoint)]
    : solved.worldFrame.solved.points.map(flattenWorldPoint);
  const courseSegments = solved.worldFrame.solved.segments.map((segment, index) => ({
    startIndex: index,
    endIndex: index + 1,
    layer: segment.layer,
    courseId: segment.courseId,
    recordDirection: boundary.courses[index]!.direction,
    recordDistance: boundary.courses[index]!.distance,
  }));
  const tieSegments = solved.worldFrame.tie
    ? [{
        startIndex: points.length - 1,
        endIndex: 0,
        layer: solved.worldFrame.tie.layer,
        recordDirection: boundary.tie!.direction,
        recordDistance: boundary.tie!.distance,
      }]
    : [];

  return createBoundaryBlock({
    id: options.id ?? createBoundaryBlockId(),
    name: boundary.name,
    points,
    segments: [...courseSegments, ...tieSegments],
    basePoint: flattenWorldPoint(solved.worldFrame.pob),
    monuments: createMonuments(boundary, solved),
    labelMode: boundary.labelMode,
    directionMode: boundary.directionMode,
    visible: boundary.visible,
    colour: boundary.colour,
    opacity: boundary.opacity,
  });
}

function createMonuments(
  boundary: Boundary,
  solved: ReturnType<typeof solveBoundaryWorldGeometry>,
): BoundaryBlock['monuments'] {
  const monuments: BoundaryBlock['monuments'] = [];

  if (boundary.pobMonument) {
    monuments.push({
      pointIndex: 0,
      layer: 'BOUNDARY',
      typeId: boundary.pobMonument.typeId,
      ...(boundary.pobMonument.description === undefined ? {} : { description: boundary.pobMonument.description }),
    });
  }

  for (let index = 0; index < boundary.courses.length; index += 1) {
    const course = boundary.courses[index]!;
    if (!course.monument) continue;
    const endpoint = solved.worldFrame.solved.courseEndpoints.find((candidate) => candidate.courseId === course.id);
    if (!endpoint) {
      throw new Error('boundary block monument could not find its source course endpoint');
    }
    monuments.push({
      pointIndex: index + 1,
      layer: 'BOUNDARY',
      typeId: course.monument.typeId,
      ...(course.monument.description === undefined ? {} : { description: course.monument.description }),
    });
  }

  if (boundary.tie && solved.worldFrame.tie) {
    monuments.push({
      pointIndex: solved.worldFrame.solved.points.length,
      layer: 'REFERENCE',
      typeId: boundary.tie.monument.typeId,
      ...(boundary.tie.monument.description === undefined ? {} : { description: boundary.tie.monument.description }),
    });
  }

  return monuments;
}

function flattenWorldPoint(point: WorldBoundaryPoint): BoundaryBlockPoint {
  return { x: point.x, y: point.y, z: 0 };
}

function createBoundaryBlockId(): BoundaryBlockId {
  const cryptoProvider = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return cryptoProvider?.randomUUID
    ? `boundary-block-${cryptoProvider.randomUUID()}`
    : `boundary-block-${Date.now()}-${++blockCounter}`;
}

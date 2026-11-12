import { deriveBoundaryCourseLabel } from './labels';
import type { BoundaryCourseId, BoundaryCourseLabelMode, BoundaryCourseLayer, BoundaryDirectionMode } from './types';

export type BoundaryBlockId = string;

export interface BoundaryBlockPoint {
  x: number;
  y: number;
  z: 0;
}

export interface TransformedBoundaryBlockPoint {
  x: number;
  y: number;
  z: number;
}

export interface BoundaryBlockSegment {
  startIndex: number;
  endIndex: number;
  layer: BoundaryCourseLayer;
  recordDirection: number;
  recordDistance: number;
  courseId?: BoundaryCourseId;
}

export interface BoundaryBlockMonument {
  pointIndex: number;
  layer: BoundaryCourseLayer;
  typeId: string;
  description?: string;
}

export interface BoundaryBlockLabel {
  text: string;
  segmentIndex: number;
}

export interface BoundaryBlockTranslation {
  x: number;
  y: number;
  z: number;
}

export interface BoundaryBlockTransform {
  translation: BoundaryBlockTranslation;
  rotationDeg: number;
  scale: number;
}

export interface BoundaryBlock {
  id: BoundaryBlockId;
  name: string;
  points: BoundaryBlockPoint[];
  segments: BoundaryBlockSegment[];
  basePoint: BoundaryBlockPoint;
  monuments: BoundaryBlockMonument[];
  labelMode: BoundaryCourseLabelMode;
  directionMode: BoundaryDirectionMode;
  labels: BoundaryBlockLabel[];
  transform: BoundaryBlockTransform;
  visible: boolean;
  colour: string;
  opacity: number;
  note?: string;
}

export type TransformedBoundaryBlock = Omit<BoundaryBlock, 'points' | 'basePoint'> & {
  points: TransformedBoundaryBlockPoint[];
  basePoint: TransformedBoundaryBlockPoint;
};

export type BoundaryBlockInput = Omit<BoundaryBlock, 'transform' | 'labels'> & {
  transform?: BoundaryBlockTransform;
};

export const IDENTITY_BOUNDARY_BLOCK_TRANSFORM: BoundaryBlockTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotationDeg: 0,
  scale: 1,
};

export function createBoundaryBlock(input: BoundaryBlockInput): BoundaryBlock {
  const transform = input.transform ?? IDENTITY_BOUNDARY_BLOCK_TRANSFORM;
  validateTransform(transform);
  const labels = deriveBoundaryBlockLabels(input);
  validateBlockReferences(input.points.length, input.segments, input.monuments, labels);

  return {
    id: input.id,
    name: input.name,
    points: input.points.map(cloneFlatPoint),
    segments: input.segments.map(cloneSegment),
    basePoint: cloneFlatPoint(input.basePoint),
    monuments: input.monuments.map(cloneMonument),
    labelMode: input.labelMode,
    directionMode: input.directionMode,
    labels,
    transform: cloneTransform(transform),
    visible: input.visible,
    colour: input.colour,
    opacity: input.opacity,
    ...(input.note === undefined ? {} : { note: input.note }),
  };
}

export function applyBoundaryBlockTransform(block: BoundaryBlock): TransformedBoundaryBlock {
  validateTransform(block.transform);
  const normalizedRotation = block.transform.rotationDeg % 360;
  const radians = (normalizedRotation * Math.PI) / 180;
  const cos = normalizedRotation === 0 ? 1 : Math.cos(radians);
  const sin = normalizedRotation === 0 ? 0 : Math.sin(radians);
  const { basePoint } = block;
  const { scale, translation } = block.transform;

  return {
    ...block,
    points: block.points.map((vertex) => transformPoint(vertex, basePoint, cos, sin, scale, translation)),
    basePoint: transformPoint(basePoint, basePoint, cos, sin, scale, translation),
    segments: block.segments.map(cloneSegment),
    monuments: block.monuments.map(cloneMonument),
    labelMode: block.labelMode,
    directionMode: block.directionMode,
    labels: deriveBoundaryBlockLabels(block),
    transform: cloneTransform(block.transform),
  };
}

export function deriveBoundaryBlockLabels(
  block: Pick<BoundaryBlock, 'segments' | 'labelMode' | 'directionMode'>,
): BoundaryBlockLabel[] {
  if (block.labelMode === 'none') return [];

  const labels: BoundaryBlockLabel[] = [];
  for (let segmentIndex = 0; segmentIndex < block.segments.length; segmentIndex += 1) {
    const segment = block.segments[segmentIndex]!;
    if (segment.courseId === undefined) continue;
    labels.push({
      text: deriveBoundaryCourseLabel(
        block.labelMode,
        block.directionMode,
        labels.length + 1,
        segment.recordDirection,
        segment.recordDistance,
        2,
      ),
      segmentIndex,
    });
  }
  return labels;
}

function transformPoint(
  vertex: BoundaryBlockPoint,
  basePoint: BoundaryBlockPoint,
  cos: number,
  sin: number,
  scale: number,
  translation: BoundaryBlockTranslation,
): TransformedBoundaryBlockPoint {
  const scaledX = scale * (vertex.x - basePoint.x);
  const scaledY = scale * (vertex.y - basePoint.y);
  const scaledZ = scale * (vertex.z - basePoint.z);

  return {
    x: basePoint.x + cos * scaledX - sin * scaledY + translation.x,
    y: basePoint.y + sin * scaledX + cos * scaledY + translation.y,
    z: basePoint.z + scaledZ + translation.z,
  };
}

export function hasBoundaryBlockScale(transform: BoundaryBlockTransform): boolean {
  validateTransform(transform);
  return transform.scale !== 1;
}

function cloneTransform(transform: BoundaryBlockTransform): BoundaryBlockTransform {
  return {
    translation: { ...transform.translation },
    rotationDeg: transform.rotationDeg,
    scale: transform.scale,
  };
}

function cloneSegment(segment: BoundaryBlockSegment): BoundaryBlockSegment {
  validateSegment(segment);
  return {
    startIndex: segment.startIndex,
    endIndex: segment.endIndex,
    layer: segment.layer,
    recordDirection: segment.recordDirection,
    recordDistance: segment.recordDistance,
    ...(segment.courseId === undefined ? {} : { courseId: segment.courseId }),
  };
}

function cloneMonument(monument: BoundaryBlockMonument): BoundaryBlockMonument {
  validateIndex(monument.pointIndex, 'boundary block monument pointIndex');
  if (monument.layer !== 'BOUNDARY' && monument.layer !== 'REFERENCE') {
    throw new Error('boundary block monument layer must be BOUNDARY or REFERENCE');
  }
  return {
    pointIndex: monument.pointIndex,
    layer: monument.layer,
    typeId: monument.typeId,
    ...(monument.description === undefined ? {} : { description: monument.description }),
  };
}

function cloneFlatPoint(point: BoundaryBlockPoint): BoundaryBlockPoint {
  validateFlatPoint(point);
  return { x: point.x, y: point.y, z: 0 };
}

function validateFlatPoint(point: BoundaryBlockPoint): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || point.z !== 0) {
    throw new Error('boundary block points must contain finite flat world points at z=0');
  }
}

function validateSegment(segment: BoundaryBlockSegment): void {
  validateIndex(segment.startIndex, 'boundary block segment startIndex');
  validateIndex(segment.endIndex, 'boundary block segment endIndex');
  if (segment.layer !== 'BOUNDARY' && segment.layer !== 'REFERENCE') {
    throw new Error('boundary block segment layer must be BOUNDARY or REFERENCE');
  }
  if (!Number.isFinite(segment.recordDirection) || !Number.isFinite(segment.recordDistance)) {
    throw new Error('boundary block record direction and distance must be finite values');
  }
}

function validateBlockReferences(
  pointCount: number,
  segments: readonly BoundaryBlockSegment[],
  monuments: readonly BoundaryBlockMonument[],
  labels: readonly BoundaryBlockLabel[],
): void {
  for (const segment of segments) {
    validateIndexInRange(segment.startIndex, pointCount, 'boundary block segment startIndex');
    validateIndexInRange(segment.endIndex, pointCount, 'boundary block segment endIndex');
  }
  for (const monument of monuments) {
    validateIndexInRange(monument.pointIndex, pointCount, 'boundary block monument pointIndex');
  }
  for (const label of labels) {
    validateIndexInRange(label.segmentIndex, segments.length, 'boundary block label segmentIndex');
  }
}

function validateIndex(index: number, label: string): void {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error(`${label} must be a nonnegative integer`);
  }
}

function validateIndexInRange(index: number, length: number, label: string): void {
  validateIndex(index, label);
  if (index >= length) {
    throw new Error(`${label} must resolve to an existing item`);
  }
}

function validateTransform(transform: BoundaryBlockTransform): void {
  if (
    !Number.isFinite(transform.translation.x) ||
    !Number.isFinite(transform.translation.y) ||
    !Number.isFinite(transform.translation.z) ||
    !Number.isFinite(transform.rotationDeg)
  ) {
    throw new Error('boundary block transform values must be finite');
  }
  if (!Number.isFinite(transform.scale) || transform.scale === 0) {
    throw new Error('boundary block scale must be finite and nonzero');
  }
}

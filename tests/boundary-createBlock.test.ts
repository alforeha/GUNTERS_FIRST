import { describe, expect, it } from 'vitest';

import { createBlock, BOUNDARY_BLOCK_LABEL_SEPARATOR } from '../src/core/boundary/createBlock';
import { deriveBoundaryCourseLabel } from '../src/core/boundary/labels';
import type { BoundaryBlock } from '../src/core/boundary/block';
import { solveBoundaryWorldGeometry } from '../src/core/boundary/world';
import type { Boundary, BoundaryCourse, BoundaryCourseLabelMode } from '../src/core/boundary/types';
import type { PdfSheetTransformInput } from '../src/core/pdf/transform';

function baseSheet(overrides: Partial<PdfSheetTransformInput> = {}): PdfSheetTransformInput {
  return {
    calibration: { method: 'known-distance', pixelsPerUnit: 100, unit: 'foot', label: '100' },
    orientation: null,
    relativeLayoutPx: { x: 0, y: 0 },
    widthPx150: 1000,
    heightPx150: 800,
    placement: null,
    ...overrides,
  };
}

function course(
  id: string,
  direction: number,
  distance: number,
  layer: BoundaryCourse['layer'] = 'BOUNDARY',
  monument?: BoundaryCourse['monument'],
): BoundaryCourse {
  return { id, direction, distance, layer, ...(monument ? { monument } : {}) };
}

function boundary(overrides: Partial<Boundary> = {}): Boundary {
  return {
    id: 'boundary-a',
    name: 'Parcel A',
    pobSheetPx: { x: 620, y: 310 },
    pobMonument: { typeId: 'pob-pin', description: 'POB' },
    tie: { monument: { typeId: 'brass-cap', description: 'Tie' }, direction: 270, distance: 40 },
    courses: [
      course('c1', 45.50631944444444, 150, 'BOUNDARY', { typeId: 'pin-1', description: 'Corner 1' }),
      course('c2', 120, 75.5, 'REFERENCE', { typeId: 'pin-2', description: 'Corner 2' }),
    ],
    directionMode: 'bearing',
    labelMode: 'number-direction-distance',
    visible: true,
    colour: '#123456',
    opacity: 0.6,
    ...overrides,
  };
}

function movedSheet(): PdfSheetTransformInput {
  return baseSheet({
    calibration: { method: 'known-distance', pixelsPerUnit: 25, unit: 'foot', label: '25' },
    orientation: 90,
    relativeLayoutPx: { x: 400, y: -250 },
    placement: {
      pairs: [],
      anchorTranslation: { x: 2000, y: -1000, z: 35 },
      anchorRotationDeg: 17,
      scale: 2,
      residualFt: null,
    },
  });
}

function expectFlat(points: readonly { z: number }[]): void {
  expect(points.every((point) => point.z === 0)).toBe(true);
}

function labelTexts(block: BoundaryBlock): string[] {
  return block.labels.map((label) => label.text);
}

describe('create boundary block snapshot', () => {
  it('creates deterministic snapshot contents with an injected id', () => {
    const b = boundary();
    const sheet = baseSheet();
    const solved = solveBoundaryWorldGeometry(b, sheet);
    const block = createBlock(b, sheet, { id: 'block-fixed' });

    expect(block.id).toBe('block-fixed');
    expect(block.name).toBe('Parcel A');
    expect(block.points).toEqual([
      ...solved.worldFrame.solved.points.map((point) => ({ x: point.x, y: point.y, z: 0 as const })),
      { x: solved.worldFrame.tie!.monumentPoint.x, y: solved.worldFrame.tie!.monumentPoint.y, z: 0 },
    ]);
    expect(block.basePoint).toEqual({ x: solved.worldFrame.pob.x, y: solved.worldFrame.pob.y, z: 0 });
    expect(block.points[0]).toEqual(block.basePoint);
    expect(block.points[1]).toEqual({ x: solved.worldFrame.solved.points[1]!.x, y: solved.worldFrame.solved.points[1]!.y, z: 0 });
    expect(block.points[2]).toEqual({ x: solved.worldFrame.solved.points[2]!.x, y: solved.worldFrame.solved.points[2]!.y, z: 0 });
    expect(block.points[3]).toEqual({ x: solved.worldFrame.tie!.monumentPoint.x, y: solved.worldFrame.tie!.monumentPoint.y, z: 0 });
    expectFlat(block.points);
    expectFlat([block.basePoint]);
    expect(block.transform).toEqual({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1 });
    expect(block.visible).toBe(true);
    expect(block.colour).toBe('#123456');
    expect(block.opacity).toBe(0.6);
  });

  it('copies course layers, reference courses, and tie reference segment', () => {
    const block = createBlock(boundary(), baseSheet(), { id: 'block-layers' });

    expect(block.segments.map((segment) => segment.layer)).toEqual(['BOUNDARY', 'REFERENCE', 'REFERENCE']);
    expect(block.segments[1]).toEqual({
      startIndex: 1,
      endIndex: 2,
      layer: 'REFERENCE',
      courseId: 'c2',
      recordDirection: 120,
      recordDistance: 75.5,
    });
    expect(block.segments[2]).toEqual({
      startIndex: 3,
      endIndex: 0,
      layer: 'REFERENCE',
      recordDirection: 270,
      recordDistance: 40,
    });
    expect(block.points[block.segments[2]!.startIndex]).toEqual(block.points[block.monuments[3]!.pointIndex]);
    expect(block.points[block.segments[2]!.endIndex]).toEqual(block.basePoint);
  });

  it('snapshots POB, course-end, and tie monuments with flat world points', () => {
    const block = createBlock(boundary(), baseSheet(), { id: 'block-monuments' });

    expect(block.monuments).toHaveLength(4);
    expect(block.monuments.map((entry) => entry.typeId)).toEqual(['pob-pin', 'pin-1', 'pin-2', 'brass-cap']);
    expect(block.monuments.map((entry) => entry.layer)).toEqual(['BOUNDARY', 'BOUNDARY', 'BOUNDARY', 'REFERENCE']);
    expect(block.monuments[0]!.pointIndex).toBe(0);
    expect(block.monuments[1]!.pointIndex).toBe(block.segments[0]!.endIndex);
    expect(block.monuments[2]!.pointIndex).toBe(block.segments[1]!.endIndex);
    expectFlat(block.monuments.map((entry) => block.points[entry.pointIndex]!));
  });

  it('omits tie geometry and tie monuments when no tie exists', () => {
    const block = createBlock(boundary({ tie: undefined }), baseSheet(), { id: 'block-no-tie' });

    expect(block.segments).toHaveLength(2);
    expect(block.points).toHaveLength(3);
    expect(block.segments.every((segment) => segment.courseId)).toBe(true);
    expect(block.monuments.map((entry) => ({ typeId: entry.typeId, layer: entry.layer }))).toEqual([
      { typeId: 'pob-pin', layer: 'BOUNDARY' },
      { typeId: 'pin-1', layer: 'BOUNDARY' },
      { typeId: 'pin-2', layer: 'BOUNDARY' },
    ]);
  });

  it('creates separate objects with fresh ids when no id is injected', () => {
    const b = boundary();
    const sheet = baseSheet();
    const first = createBlock(b, sheet);
    const second = createBlock(b, sheet);

    expect(first.id).toMatch(/^boundary-block-/);
    expect(second.id).toMatch(/^boundary-block-/);
    expect(first.id).not.toBe(second.id);
    expect(first).not.toBe(second);
    expect(first.points).not.toBe(second.points);
    expect(first.segments).not.toBe(second.segments);
    expect(first.labels).not.toBe(second.labels);
  });

  it('is independent from boundary edits after creation', () => {
    const oldBoundary = boundary();
    const oldBlock = createBlock(oldBoundary, baseSheet(), { id: 'block-old' });
    const changedBoundary = boundary({
      courses: [
        course('c1', 10, 200.25, 'REFERENCE', { typeId: 'changed-pin' }),
        oldBoundary.courses[1]!,
      ],
      tie: { monument: { typeId: 'changed-tie' }, direction: 180, distance: 55 },
      labelMode: 'distance',
      directionMode: 'azimuth',
    });

    const newBlock = createBlock(changedBoundary, baseSheet(), { id: 'block-new' });

    expect(oldBlock).toEqual(createBlock(oldBoundary, baseSheet(), { id: 'block-old' }));
    expect(newBlock.points).not.toEqual(oldBlock.points);
    expect(newBlock.segments.map((segment) => segment.layer)).not.toEqual(oldBlock.segments.map((segment) => segment.layer));
    expect(newBlock.monuments).not.toEqual(oldBlock.monuments);
    expect(oldBlock.labelMode).toBe('number-direction-distance');
    expect(oldBlock.directionMode).toBe('bearing');
    expect(labelTexts(newBlock)).toEqual(['200.25', '75.50']);
    expect(labelTexts(oldBlock)).toEqual([
      'L1  N 45-30-22.75 E  150.00',
      'L2  S 60-00-00.00 E  75.50',
    ]);
  });

  it('does not follow page movement after creation', () => {
    const b = boundary();
    const original = createBlock(b, baseSheet(), { id: 'block-page-old' });
    const boundaryOnMovedPage = createBlock(b, movedSheet(), { id: 'block-page-new' });

    expect(original).toEqual(createBlock(b, baseSheet(), { id: 'block-page-old' }));
    expect(boundaryOnMovedPage.points).not.toEqual(original.points);
    expect(boundaryOnMovedPage.basePoint).not.toEqual(original.basePoint);
  });

  it('stores absolute survey coordinates from a placed page in the millions', () => {
    const b = boundary({
      pobSheetPx: { x: 500, y: 400 },
      courses: [course('east', 90, 25)],
      tie: undefined,
    });
    const sheet = baseSheet({
      placement: {
        pairs: [],
        anchorTranslation: { x: 3_510_094.125, y: 1_572_030.5, z: 42 },
        anchorRotationDeg: 0,
        scale: 1,
        residualFt: null,
      },
    });

    const block = createBlock(b, sheet, { id: 'block-absolute' });

    expect(block.basePoint).toEqual({ x: 3_510_094.125, y: 1_572_030.5, z: 0 });
    expect(block.points[0]).toEqual({ x: 3_510_094.125, y: 1_572_030.5, z: 0 });
    expect(block.points[1]).toEqual({ x: 3_510_119.125, y: 1_572_030.5, z: 0 });
  });

  it.each([
    ['none', []],
    ['number', ['L1', 'L2']],
    ['direction', ['N 45-30-22.75 E', 'S 60-00-00.00 E']],
    ['distance', ['150.00', '75.50']],
    ['direction-distance', ['N 45-30-22.75 E  150.00', 'S 60-00-00.00 E  75.50']],
    ['number-direction-distance', ['L1  N 45-30-22.75 E  150.00', 'L2  S 60-00-00.00 E  75.50']],
  ] satisfies [BoundaryCourseLabelMode, string[]][])('flattens %s label text', (labelMode, expected) => {
    const block = createBlock(boundary({ labelMode }), baseSheet(), { id: `block-${labelMode}` });

    expect(labelTexts(block)).toEqual(expected);
    expect(block.labels.every((label) => block.segments[label.segmentIndex]!.courseId !== undefined)).toBe(true);
  });

  it('uses bearing or azimuth direction text at creation time only', () => {
    const bearingBlock = createBlock(boundary({ directionMode: 'bearing', labelMode: 'direction' }), baseSheet(), {
      id: 'block-bearing',
    });
    const azimuthBlock = createBlock(boundary({ directionMode: 'azimuth', labelMode: 'direction' }), baseSheet(), {
      id: 'block-azimuth',
    });

    expect(labelTexts(bearingBlock)).toEqual(['N 45-30-22.75 E', 'S 60-00-00.00 E']);
    expect(labelTexts(azimuthBlock)).toEqual(['45.50631944444444', '120.0']);
    expect(labelTexts(bearingBlock)).not.toEqual(labelTexts(azimuthBlock));
  });

  it('uses the shared label derivation byte for byte', () => {
    const b = boundary({ labelMode: 'number-direction-distance' });
    const block = createBlock(b, baseSheet(), { id: 'block-shared-labels' });

    expect(labelTexts(block)).toEqual(
      b.courses.map((entry, index) =>
        deriveBoundaryCourseLabel(b.labelMode, b.directionMode, index + 1, entry.direction, entry.distance, 2),
      ),
    );
  });

  it('numbers courses sequentially from one and skips the tie', () => {
    const block = createBlock(boundary({ labelMode: 'number' }), baseSheet(), { id: 'block-numbering' });

    expect(labelTexts(block)).toEqual(['L1', 'L2']);
    expect(block.labels.map((label) => label.segmentIndex)).toEqual([0, 1]);
    expect(block.segments[2]!.courseId).toBeUndefined();
  });

  it('documents and uses two spaces as the label separator', () => {
    expect(BOUNDARY_BLOCK_LABEL_SEPARATOR).toBe('  ');
    expect(BOUNDARY_BLOCK_LABEL_SEPARATOR).toHaveLength(2);
    expect(labelTexts(createBlock(boundary({ labelMode: 'direction-distance' }), baseSheet(), { id: 'block-sep' }))[0]).toBe(
      'N 45-30-22.75 E  150.00',
    );
  });

  it('keeps every segment, monument, and label index in range', () => {
    const block = createBlock(boundary(), baseSheet(), { id: 'block-ranges' });

    for (const segment of block.segments) {
      expect(block.points[segment.startIndex]).toBeDefined();
      expect(block.points[segment.endIndex]).toBeDefined();
    }
    for (const monument of block.monuments) {
      expect(block.points[monument.pointIndex]).toBeDefined();
    }
    for (const label of block.labels) {
      expect(block.segments[label.segmentIndex]).toBeDefined();
      expect(block.segments[label.segmentIndex]!.courseId).toBeDefined();
    }
  });

  it('resolves the tie segment from tie monument to POB by index', () => {
    const block = createBlock(boundary(), baseSheet(), { id: 'block-tie-index' });
    const tieSegment = block.segments[2]!;
    const tieMonument = block.monuments[3]!;

    expect(tieSegment).toEqual({
      startIndex: tieMonument.pointIndex,
      endIndex: 0,
      layer: 'REFERENCE',
      recordDirection: 270,
      recordDistance: 40,
    });
    expect(block.points[tieSegment.startIndex]).toEqual(block.points[tieMonument.pointIndex]);
    expect(block.points[tieSegment.endIndex]).toEqual(block.basePoint);
    expect(block.labels.map((label) => label.segmentIndex)).not.toContain(2);
  });
});

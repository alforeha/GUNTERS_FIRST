import { describe, expect, it } from 'vitest';

import { solveBoundarySheetGeometry, solveBoundaryWorldGeometry, type WorldBoundaryPoint } from '../src/core/boundary/world';
import type { Boundary, BoundaryCourse } from '../src/core/boundary/types';
import { sheetToWorld, worldToSheet, type PdfSheetTransformInput, type PdfTransformPoint2 } from '../src/core/pdf/transform';

const FOOTPRINT_TOLERANCE = 1e-9;
const DISTANCE_TOLERANCE = 1e-10;

function baseSheet(overrides: Partial<PdfSheetTransformInput> = {}): PdfSheetTransformInput {
  return {
    calibration: { method: 'known-distance', pixelsPerUnit: 100, unit: 'foot', label: 'test' },
    orientation: null,
    relativeLayoutPx: { x: 0, y: 0 },
    widthPx150: 1000,
    heightPx150: 800,
    placement: null,
    ...overrides,
  };
}

function boundary(overrides: Partial<Boundary> = {}): Boundary {
  return {
    id: 'boundary',
    name: 'Boundary',
    pobSheetPx: { x: 620, y: 310 },
    courses: [
      course('north', 0, 100),
      course('east', 90, 80),
      course('southwest', 225, 50),
      course('northwest', 315, 40, 'REFERENCE'),
    ],
    directionMode: 'bearing',
    labelMode: 'direction-distance',
    visible: true,
    colour: '#e84f8a',
    opacity: 1,
    ...overrides,
  };
}

function course(
  id: string,
  direction: number,
  distance: number,
  layer: BoundaryCourse['layer'] = 'BOUNDARY',
): BoundaryCourse {
  return { id, direction, distance, layer };
}

function sheetFootprint(
  b: Boundary,
  sheet: PdfSheetTransformInput,
  origin: readonly [number, number, number] = [0, 0, 0],
): PdfTransformPoint2[] {
  return solveBoundaryWorldGeometry(b, sheet, origin).worldFrame.solved.points.map((point) =>
    worldToSheet(sheet, point, origin),
  );
}

function expectPointClose(actual: PdfTransformPoint2, expected: PdfTransformPoint2, tolerance = FOOTPRINT_TOLERANCE): void {
  expect(Math.abs(actual.x - expected.x)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.y - expected.y)).toBeLessThanOrEqual(tolerance);
}

function distance(a: WorldBoundaryPoint, b: WorldBoundaryPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function maxConsecutiveDistanceError(result: ReturnType<typeof solveBoundaryWorldGeometry>, courses: BoundaryCourse[]): number {
  let maxError = 0;
  for (let i = 0; i < courses.length; i += 1) {
    maxError = Math.max(maxError, Math.abs(distance(result.worldFrame.solved.points[i]!, result.worldFrame.solved.points[i + 1]!) - courses[i]!.distance));
  }
  return maxError;
}

describe('boundary world solve', () => {
  it('solves an unrotated, untranslated page with a hand-computed due-north course', () => {
    const sheet = baseSheet();
    const b = boundary({ pobSheetPx: { x: 500, y: 400 }, courses: [course('north', 0, 100)] });
    const result = solveBoundaryWorldGeometry(b, sheet);

    expect(result.worldFrame.pob).toEqual(sheetToWorld(sheet, b.pobSheetPx));
    expect(result.worldFrame.solved.points[0]).toEqual(result.worldFrame.pob);
    expect(result.worldFrame.solved.points[1]).toEqual({ x: 0, y: 100, z: 0 });
    expect(result.recordFrame.solved.points[1]).toEqual({ x: 0, y: 100 });
  });

  it('keeps the sheet pixel footprint invariant under rigid page movement and rotation', () => {
    const b = boundary();
    const sheetA = baseSheet();
    const sheetB = baseSheet({
      orientation: 90,
      relativeLayoutPx: { x: 210, y: -135 },
      placement: {
        pairs: [],
        anchorTranslation: { x: 1200, y: 2400, z: 35 },
        anchorRotationDeg: 17.25,
        scale: 3.5,
        residualFt: null,
      },
    });
    const originA = [0, 0, 0] as const;
    const originB = [775, 1800, 12] as const;

    const footprintA = sheetFootprint(b, sheetA, originA);
    const footprintB = sheetFootprint(b, sheetB, originB);

    expect(footprintA).toHaveLength(footprintB.length);
    for (let i = 0; i < footprintA.length; i += 1) {
      expectPointClose(footprintB[i]!, footprintA[i]!);
    }
  });

  it('returns sheet-space geometry with the POB round-tripped to boundary sheet pixels', () => {
    const b = boundary();
    const result = solveBoundarySheetGeometry(b, baseSheet({ orientation: 12.5 }));

    expectPointClose(result.pob, b.pobSheetPx);
    expectPointClose(result.solved.points[0]!, b.pobSheetPx);
    expect(result.solved.segments.map((segment) => segment.layer)).toEqual(['BOUNDARY', 'BOUNDARY', 'BOUNDARY', 'REFERENCE']);
    expect(result.labels.map((label) => label.text)).toEqual([
      'N  100.00',
      'E  80.00',
      'S 45-00-00.00 W  50.00',
      'N 45-00-00.00 W  40.00',
    ]);
  });

  it('keeps the sheet-space solve identical under translated, rotated, placed, and rebased pages', () => {
    const b = boundary({
      tie: { monument: { typeId: 'tie' }, direction: 270, distance: 25 },
    });
    const sheetA = baseSheet();
    const sheetB = baseSheet({
      orientation: 90,
      relativeLayoutPx: { x: 210, y: -135 },
      placement: {
        pairs: [],
        anchorTranslation: { x: 1200, y: 2400, z: 35 },
        anchorRotationDeg: 17.25,
        scale: 3.5,
        residualFt: null,
      },
    });
    const resultA = solveBoundarySheetGeometry(b, sheetA, [0, 0, 0]);
    const resultB = solveBoundarySheetGeometry(b, sheetB, [775, 1800, 12]);

    expect(resultB.labels).toEqual(resultA.labels);
    expect(resultB.solved.points).toHaveLength(resultA.solved.points.length);
    for (let i = 0; i < resultA.solved.points.length; i += 1) {
      expectPointClose(resultB.solved.points[i]!, resultA.solved.points[i]!);
    }
    for (let i = 0; i < resultA.solved.segments.length; i += 1) {
      expect(resultB.solved.segments[i]!.layer).toBe(resultA.solved.segments[i]!.layer);
      expectPointClose(resultB.solved.segments[i]!.startPoint, resultA.solved.segments[i]!.startPoint);
      expectPointClose(resultB.solved.segments[i]!.endPoint, resultA.solved.segments[i]!.endPoint);
    }
    expect(resultB.tie).not.toBeNull();
    expectPointClose(resultB.tie!.pobPoint, resultA.tie!.pobPoint);
    expectPointClose(resultB.tie!.monumentPoint, resultA.tie!.monumentPoint);
  });

  it('changes the sheet-space solve when calibration changes', () => {
    const b = boundary();
    const normal = solveBoundarySheetGeometry(b, baseSheet({ calibration: { method: 'known-distance', pixelsPerUnit: 100, unit: 'foot', label: '100' } }));
    const recalibrated = solveBoundarySheetGeometry(b, baseSheet({ calibration: { method: 'known-distance', pixelsPerUnit: 25, unit: 'foot', label: '25' } }));

    expect(normal.pob).toEqual(recalibrated.pob);
    expect(normal.solved.points[1]).not.toEqual(recalibrated.solved.points[1]);
  });

  it('changes sheet pixel footprint but not world distances when only calibration changes', () => {
    const b = boundary();
    const normal = solveBoundaryWorldGeometry(b, baseSheet({ calibration: { method: 'known-distance', pixelsPerUnit: 100, unit: 'foot', label: '100' } }));
    const recalibratedSheet = baseSheet({ calibration: { method: 'known-distance', pixelsPerUnit: 25, unit: 'foot', label: '25' } });
    const recalibrated = solveBoundaryWorldGeometry(b, recalibratedSheet);
    const normalFootprint = sheetFootprint(b, baseSheet({ calibration: { method: 'known-distance', pixelsPerUnit: 100, unit: 'foot', label: '100' } }));
    const recalibratedFootprint = sheetFootprint(b, recalibratedSheet);

    expect(recalibratedFootprint[1]).not.toEqual(normalFootprint[1]);
    expect(maxConsecutiveDistanceError(normal, b.courses)).toBeLessThanOrEqual(DISTANCE_TOLERANCE);
    expect(maxConsecutiveDistanceError(recalibrated, b.courses)).toBeLessThanOrEqual(DISTANCE_TOLERANCE);
    expect(recalibrated.recordFrame.solved.points).toEqual(normal.recordFrame.solved.points);
  });

  it('preserves course distances in world space under page transforms', () => {
    const b = boundary();
    const sheet = baseSheet({
      orientation: 33.5,
      relativeLayoutPx: { x: -500, y: 270 },
      placement: {
        pairs: [],
        anchorTranslation: { x: -3500, y: 1700, z: 5 },
        anchorRotationDeg: 11.125,
        scale: 9,
        residualFt: null,
      },
    });

    const error = maxConsecutiveDistanceError(solveBoundaryWorldGeometry(b, sheet, [100, -200, 3]), b.courses);

    expect(error).toBeLessThanOrEqual(DISTANCE_TOLERANCE);
  });

  it('computes closure in the record frame so rotation does not change direction or ratio', () => {
    const b = boundary();
    const unrotated = solveBoundaryWorldGeometry(b, baseSheet());
    const rotated = solveBoundaryWorldGeometry(
      b,
      baseSheet({
        orientation: 30,
        placement: {
          pairs: [],
          anchorTranslation: { x: 1000, y: 2000, z: 10 },
          anchorRotationDeg: 15,
          scale: 1,
          residualFt: null,
        },
      }),
      [900, 1900, 5],
    );

    expect(rotated.recordFrame.closure.direction).toBe(unrotated.recordFrame.closure.direction);
    expect(rotated.recordFrame.closure.ratio).toBe(unrotated.recordFrame.closure.ratio);
    expect(rotated.recordFrame.closure.direction).toBe(189.9847581909853);
    expect(rotated.recordFrame.closure.ratio).toBe(2.437522894419424);
  });

  it('solves the tie monument into the world frame without adding points or segments', () => {
    const b = boundary({
      courses: [course('same-call', 45, 100)],
      tie: { monument: { typeId: 'iron-pin' }, direction: 45, distance: 100 },
    });
    const result = solveBoundaryWorldGeometry(b, baseSheet({ orientation: 20 }));
    const courseVector = {
      x: result.worldFrame.solved.points[1]!.x - result.worldFrame.pob.x,
      y: result.worldFrame.solved.points[1]!.y - result.worldFrame.pob.y,
    };
    const tieVector = {
      x: result.worldFrame.tie!.monumentPoint.x - result.worldFrame.pob.x,
      y: result.worldFrame.tie!.monumentPoint.y - result.worldFrame.pob.y,
    };

    expect(result.worldFrame.tie?.layer).toBe('REFERENCE');
    expect(courseVector.x * tieVector.x + courseVector.y * tieVector.y).toBeLessThan(0);
    expect(result.worldFrame.solved.points).toHaveLength(2);
    expect(result.worldFrame.solved.segments).toHaveLength(1);
  });

  it('returns the world POB and no geometry for zero courses', () => {
    const b = boundary({ courses: [] });
    const result = solveBoundaryWorldGeometry(b, baseSheet({ orientation: 12 }));

    expect(result.worldFrame.solved.points).toEqual([result.worldFrame.pob]);
    expect(result.worldFrame.solved.segments).toEqual([]);
    expect(result.worldFrame.solved.courseEndpoints).toEqual([]);
    expect(result.recordFrame.closure.direction).toBeNull();
  });

  it('is deterministic bit for bit on repeat calls', () => {
    const b = boundary();
    const sheet = baseSheet({ orientation: 12.345, relativeLayoutPx: { x: 44, y: -55 } });

    expect(solveBoundaryWorldGeometry(b, sheet)).toEqual(solveBoundaryWorldGeometry(b, sheet));
  });

  it('solves linearly when the POB is outside the sheet bounds', () => {
    const b = boundary({ pobSheetPx: { x: -250, y: 1250 }, courses: [course('east', 90, 25)] });
    const sheet = baseSheet({ orientation: 90, relativeLayoutPx: { x: 500, y: -200 } });
    const result = solveBoundaryWorldGeometry(b, sheet);

    expect(result.worldFrame.pob).toEqual(sheetToWorld(sheet, b.pobSheetPx));
    expect(distance(result.worldFrame.solved.points[0]!, result.worldFrame.solved.points[1]!)).toBe(25);
  });
});

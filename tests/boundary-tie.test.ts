import { describe, expect, it } from 'vitest';

import { solveBoundaryCourses } from '../src/core/boundary/solve';
import { solveBoundaryTie } from '../src/core/boundary/tie';
import type { BoundarySheetPoint, BoundaryTie } from '../src/core/boundary/types';

const POB = { x: 1000, y: 5000 };

function tie(direction: number, distance: number): BoundaryTie {
  return { monument: { typeId: 'found-pin' }, direction, distance };
}

function expectPointClose(actual: BoundarySheetPoint, expected: BoundarySheetPoint): void {
  expect(actual.x).toBeCloseTo(expected.x, 10);
  expect(actual.y).toBeCloseTo(expected.y, 10);
}

describe('boundary tie solve', () => {
  it('solves cardinal ties backward from the POB to the referenced monument', () => {
    expectPointClose(solveBoundaryTie(POB, tie(0, 100))!.monumentPoint, { x: 1000, y: 4900 });
    expectPointClose(solveBoundaryTie(POB, tie(90, 100))!.monumentPoint, { x: 900, y: 5000 });
    expectPointClose(solveBoundaryTie(POB, tie(180, 100))!.monumentPoint, { x: 1000, y: 5100 });
    expectPointClose(solveBoundaryTie(POB, tie(270, 100))!.monumentPoint, { x: 1100, y: 5000 });
  });

  it('solves diagonal and off-diagonal ties with hand-computed values', () => {
    expectPointClose(solveBoundaryTie(POB, tie(45, Math.SQRT2 * 100))!.monumentPoint, { x: 900, y: 4900 });
    expectPointClose(solveBoundaryTie(POB, tie(135, Math.SQRT2 * 100))!.monumentPoint, { x: 900, y: 5100 });
    expectPointClose(solveBoundaryTie(POB, tie(30, 200))!.monumentPoint, { x: 900, y: 4826.794919243112 });
  });

  it('returns the POB unchanged and marks the tie as REFERENCE', () => {
    const result = solveBoundaryTie(POB, tie(90, 100))!;

    expect(result.pobPoint).toBe(POB);
    expect(result.pobPoint).toEqual({ x: 1000, y: 5000 });
    expect(result.layer).toBe('REFERENCE');
  });

  it('handles an absent tie without throwing', () => {
    expect(solveBoundaryTie(POB)).toBeNull();
  });

  it('keeps the same call on the opposite side of the POB from a course', () => {
    const courseResult = solveBoundaryCourses(POB, [{ id: 'same-call', direction: 90, distance: 100, layer: 'BOUNDARY' }]);
    const tieResult = solveBoundaryTie(POB, tie(90, 100))!;

    expectPointClose(courseResult.points[1]!, { x: 1100, y: 5000 });
    expectPointClose(tieResult.monumentPoint, { x: 900, y: 5000 });
  });

  it('does not add ties to course solving results', () => {
    const courses = [{ id: 'boundary', direction: 0, distance: 100, layer: 'BOUNDARY' as const }];
    const courseResult = solveBoundaryCourses(POB, courses);
    const tieResult = solveBoundaryTie(POB, tie(0, 100))!;

    expect(courseResult.points).toHaveLength(2);
    expect(courseResult.segments.map((segment) => segment.courseId)).toEqual(['boundary']);
    expect(courseResult.courseEndpoints.map((endpoint) => endpoint.courseId)).toEqual(['boundary']);
    expect(tieResult.monumentPoint).toEqual({ x: 1000, y: 4900 });
  });

  it('solves the same tie twice with bit-for-bit identical values', () => {
    const input = tie(30, 123.45678901234567);

    expect(solveBoundaryTie(POB, input)).toEqual(solveBoundaryTie(POB, input));
  });
});

import { describe, expect, it } from 'vitest';

import { solveBoundaryCourses } from '../src/core/boundary/solve';
import type { BoundaryCourse, BoundarySheetPoint } from '../src/core/boundary/types';

const POB = { x: 1000, y: 5000 };
const TOLERANCE = 1e-10;

function course(id: string, direction: number, distance: number, layer: BoundaryCourse['layer'] = 'BOUNDARY') {
  return { id, direction, distance, layer };
}

function expectPointClose(actual: BoundarySheetPoint, expected: BoundarySheetPoint): void {
  expect(actual.x).toBeCloseTo(expected.x, 10);
  expect(actual.y).toBeCloseTo(expected.y, 10);
}

describe('boundary solve', () => {
  it('solves a due north course from a nonzero POB', () => {
    const result = solveBoundaryCourses(POB, [course('north', 0, 100)]);

    // dEast = 100 * sin(0) = 0
    // dNorth = 100 * cos(0) = 100
    expectPointClose(result.points[1]!, { x: 1000, y: 5100 });
  });

  it('solves a due east course from a nonzero POB', () => {
    const result = solveBoundaryCourses(POB, [course('east', 90, 100)]);

    // dEast = 100 * sin(pi / 2) = 100
    // dNorth = 100 * cos(pi / 2) = about 0
    expectPointClose(result.points[1]!, { x: 1100, y: 5000 });
  });

  it('solves a due south course from a nonzero POB', () => {
    const result = solveBoundaryCourses(POB, [course('south', 180, 100)]);

    // dEast = 100 * sin(pi) = about 1.2246467991473532e-14
    // dNorth = 100 * cos(pi) = -100
    expectPointClose(result.points[1]!, { x: 1000, y: 4900 });
  });

  it('solves a due west course from a nonzero POB', () => {
    const result = solveBoundaryCourses(POB, [course('west', 270, 100)]);

    // dEast = 100 * sin(3 * pi / 2) = -100
    // dNorth = 100 * cos(3 * pi / 2) = about 0
    expectPointClose(result.points[1]!, { x: 900, y: 5000 });
  });

  it('solves diagonal and off-diagonal courses with hand-computed values', () => {
    const result = solveBoundaryCourses(POB, [
      course('ne-45', 45, Math.SQRT2 * 100),
      course('se-135', 135, Math.SQRT2 * 100),
      course('ne-30', 30, 200),
    ]);

    // 45 degrees: dEast = sqrt(2) * 100 * sin(45) = 100
    // 45 degrees: dNorth = sqrt(2) * 100 * cos(45) = 100
    expectPointClose(result.points[1]!, { x: 1100, y: 5100 });
    // 135 degrees: dEast = sqrt(2) * 100 * sin(135) = 100
    // 135 degrees: dNorth = sqrt(2) * 100 * cos(135) = -100
    expectPointClose(result.points[2]!, { x: 1200, y: 5000 });
    // 30 degrees: dEast = 200 * 0.5 = 100
    // 30 degrees: dNorth = 200 * sqrt(3) / 2 = 173.20508075688772
    expectPointClose(result.points[3]!, { x: 1300, y: 5173.205080756888 });
  });

  it('checks every intermediate point in a chained traverse', () => {
    const result = solveBoundaryCourses(POB, [
      course('north', 0, 100),
      course('east', 90, 50),
      course('south', 180, 25),
      course('west', 270, 10),
    ]);

    // P0 = (1000, 5000)
    // P1 = P0 + (0, 100) = (1000, 5100)
    // P2 = P1 + (50, 0) = (1050, 5100)
    // P3 = P2 + (0, -25) = (1050, 5075)
    // P4 = P3 + (-10, 0) = (1040, 5075)
    expectPointClose(result.points[0]!, { x: 1000, y: 5000 });
    expectPointClose(result.points[1]!, { x: 1000, y: 5100 });
    expectPointClose(result.points[2]!, { x: 1050, y: 5100 });
    expectPointClose(result.points[3]!, { x: 1050, y: 5075 });
    expectPointClose(result.points[4]!, { x: 1040, y: 5075 });
  });

  it('reports a four-course square residual without requiring exact closure', () => {
    const result = solveBoundaryCourses(POB, [
      course('north', 0, 100),
      course('east', 90, 100),
      course('south', 180, 100),
      course('west', 270, 100),
    ]);

    const end = result.points[4]!;
    const residual = { x: end.x - POB.x, y: end.y - POB.y };

    expectPointClose(end, POB);
    expect(residual.x).toBe(0);
    expect(residual.y).toBe(0);
  });

  it('pins the nonzero four-course square residual at the origin', () => {
    const worldPob = { x: 0, y: 0 };
    const result = solveBoundaryCourses(worldPob, [
      course('north', 0, 100),
      course('east', 90, 100),
      course('south', 180, 100),
      course('west', 270, 100),
    ]);

    const end = result.points[4]!;
    const residual = { x: end.x - worldPob.x, y: end.y - worldPob.y };

    // The solver does not close exactly. The zero residual at large coordinates
    // is floating point absorption, so closure code must never assume exact zero
    // or divide by one.
    expect(residual.x).toBe(1.4210854715202004e-14);
    expect(residual.y).toBe(-1.8369701987210297e-14);
  });

  it('allows an open three-course traverse and does not add a closing segment', () => {
    const courses = [course('north', 0, 100), course('east', 90, 100), course('south', 180, 50)];
    const result = solveBoundaryCourses(POB, courses);

    expect(result.points).toHaveLength(courses.length + 1);
    expect(result.segments).toHaveLength(courses.length);
    expect(result.segments.map((segment) => segment.courseId)).toEqual(['north', 'east', 'south']);
    expectPointClose(result.points[3]!, { x: 1100, y: 5050 });
  });

  it('returns just the POB for an empty course list', () => {
    const result = solveBoundaryCourses(POB, []);

    expect(result.points).toEqual([POB]);
    expect(result.segments).toEqual([]);
    expect(result.courseEndpoints).toEqual([]);
  });

  it('recomputes downstream points when editing a middle course direction', () => {
    const before = solveBoundaryCourses(POB, [course('a', 0, 100), course('b', 90, 100), course('c', 0, 50)]);
    const after = solveBoundaryCourses(POB, [course('a', 0, 100), course('b', 180, 100), course('c', 0, 50)]);

    expect(after.points[0]).toEqual(before.points[0]);
    expect(after.points[1]).toEqual(before.points[1]);
    expect(after.points[2]).not.toEqual(before.points[2]);
    expect(after.points[3]).not.toEqual(before.points[3]);
    expectPointClose(after.points[2]!, { x: 1000, y: 5000 });
    expectPointClose(after.points[3]!, { x: 1000, y: 5050 });
  });

  it('recomputes deterministically when inserting and removing a course', () => {
    const originalCourses = [course('a', 0, 100), course('b', 90, 100)];
    const insertedCourses = [course('a', 0, 100), course('inserted', 180, 40), course('b', 90, 100)];
    const original = solveBoundaryCourses(POB, originalCourses);
    const inserted = solveBoundaryCourses(POB, insertedCourses);
    const removed = solveBoundaryCourses(POB, originalCourses);

    expect(inserted.points[0]).toEqual(original.points[0]);
    expect(inserted.points[1]).toEqual(original.points[1]);
    expect(inserted.points[2]).not.toEqual(original.points[2]);
    expect(inserted.points[3]).not.toEqual(original.points[2]);
    expect(removed).toEqual(original);
  });

  it('advances a REFERENCE-layer course and carries its layer into the segment', () => {
    const result = solveBoundaryCourses(POB, [course('ref', 90, 25, 'REFERENCE'), course('boundary', 0, 10)]);

    expect(result.segments[0]).toMatchObject({ courseId: 'ref', layer: 'REFERENCE' });
    expectPointClose(result.points[1]!, { x: 1025, y: 5000 });
    expectPointClose(result.points[2]!, { x: 1025, y: 5010 });
  });

  it('returns per-course endpoints with source ids', () => {
    const result = solveBoundaryCourses(POB, [course('a', 0, 10), course('b', 90, 20)]);

    expect(result.courseEndpoints[1]).toEqual({
      courseId: 'b',
      startPoint: { x: 1000, y: 5010 },
      endPoint: { x: 1020, y: 5010 },
    });
    expect(result.courseEndpoints).toEqual([
      { courseId: 'a', startPoint: result.points[0], endPoint: result.points[1] },
      { courseId: 'b', startPoint: result.points[1], endPoint: result.points[2] },
    ]);
  });

  it('solves the same input twice with identical values', () => {
    const courses = [course('a', 30, 123.45678901234567), course('b', 135, 50)];

    expect(solveBoundaryCourses(POB, courses)).toEqual(solveBoundaryCourses(POB, courses));
  });

  it('retains a distance with more than two decimals in the solved coordinate', () => {
    const result = solveBoundaryCourses(POB, [course('precise', 90, 10.12345678901235)]);

    // dEast = 10.12345678901235 * sin(90) = 10.12345678901235
    // x = 1000 + 10.12345678901235 = 1010.1234567890124 in Float64
    expect(result.points[1]!.x).toBe(1010.1234567890124);
    expect(result.points[1]!.x).not.toBe(1010.12);
  });

  it('keeps cardinal radian artifacts within the documented tolerance', () => {
    const south = solveBoundaryCourses(POB, [course('south', 180, 100)]);

    expect(Math.abs(south.points[1]!.x - 1000)).toBeLessThan(TOLERANCE);
  });
});

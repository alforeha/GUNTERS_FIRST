import { describe, expect, it } from 'vitest';

import { computeBoundaryClosure } from '../src/core/boundary/closure';
import { solveBoundaryCourses, type SolvedBoundary } from '../src/core/boundary/solve';
import type { BoundaryCourse, BoundarySheetPoint } from '../src/core/boundary/types';

const POB = { x: 1000, y: 5000 };

function course(id: string, direction: number, distance: number, layer: BoundaryCourse['layer'] = 'BOUNDARY') {
  return { id, direction, distance, layer };
}

function solvedFromPoints(points: BoundarySheetPoint[]): SolvedBoundary {
  return {
    points,
    segments: [],
    courseEndpoints: [],
  };
}

describe('boundary closure', () => {
  it('computes the known southwest vector from the last solved point back to the POB', () => {
    const courses = [course('north', 0, 100), course('east', 90, 100)];
    const solved = solveBoundaryCourses(POB, courses);

    const result = computeBoundaryClosure(POB, courses, solved);

    expect(result.dEast).toBe(-100);
    expect(result.dNorth).toBe(-100);
    expect(result.distance).toBe(141.42135623730951);
    expect(result.direction).toBe(225);
    expect(result.boundaryLength).toBe(200);
    expect(result.totalLength).toBe(200);
    expect(result.ratio).toBe(1.414213562373095);
  });

  it('returns null direction and ratio for exact zero closure', () => {
    const courses = [
      course('north', 0, 100),
      course('east', 90, 100),
      course('south', 180, 100),
      course('west', 270, 100),
    ];
    const solved = solveBoundaryCourses(POB, courses);

    const result = computeBoundaryClosure(POB, courses, solved);

    expect(result.dEast).toBe(0);
    expect(result.dNorth).toBe(0);
    expect(result.distance).toBe(0);
    expect(result.direction).toBeNull();
    expect(result.boundaryLength).toBe(400);
    expect(result.totalLength).toBe(400);
    expect(result.ratio).toBeNull();
  });

  it('preserves the near-zero closure vector and large ratio without clamping', () => {
    const pob = { x: 0, y: 0 };
    const courses = [
      course('north', 0, 100),
      course('east', 90, 100),
      course('south', 180, 100),
      course('west', 270, 100),
    ];
    const solved = solveBoundaryCourses(pob, courses);

    const result = computeBoundaryClosure(pob, courses, solved);

    expect(result.dEast).toBe(-1.4210854715202004e-14);
    expect(result.dNorth).toBe(1.8369701987210297e-14);
    expect(result.distance).toBe(2.3224864753868792e-14);
    expect(result.direction).toBe(322.27435998501096);
    expect(result.boundaryLength).toBe(400);
    expect(result.totalLength).toBe(400);
    expect(result.ratio).toBe(17222920531038532);
  });

  it('uses atan2 east then north through all four quadrants', () => {
    const cases = [
      { lastPoint: { x: -1, y: -1 }, direction: 45 },
      { lastPoint: { x: 1, y: -1 }, direction: 315 },
      { lastPoint: { x: 1, y: 1 }, direction: 225 },
      { lastPoint: { x: -1, y: 1 }, direction: 135 },
    ];
    const courses = [course('a', 0, 1)];

    for (const { lastPoint, direction } of cases) {
      const result = computeBoundaryClosure({ x: 0, y: 0 }, courses, solvedFromPoints([{ x: 0, y: 0 }, lastPoint]));

      expect(result.direction).toBe(direction);
    }
  });

  it('excludes REFERENCE distance from boundary length and includes it in total length', () => {
    const courses = [
      course('reference', 90, 25, 'REFERENCE'),
      course('boundary-a', 0, 10),
      course('boundary-b', 180, 15),
    ];
    const solved = solveBoundaryCourses(POB, courses);

    const result = computeBoundaryClosure(POB, courses, solved);

    expect(result.boundaryLength).toBe(25);
    expect(result.totalLength).toBe(50);
    expect(result.distance).toBe(25.495097567963924);
    expect(result.ratio).toBe(0.9805806756909201);
  });

  it('returns all null fields for zero courses', () => {
    const result = computeBoundaryClosure(POB, [], solveBoundaryCourses(POB, []));

    expect(result).toEqual({
      dEast: null,
      dNorth: null,
      distance: null,
      direction: null,
      boundaryLength: null,
      totalLength: null,
      ratio: null,
    });
  });

  it('computes a one-course closure vector', () => {
    const courses = [course('east', 90, 100)];
    const solved = solveBoundaryCourses(POB, courses);

    const result = computeBoundaryClosure(POB, courses, solved);

    expect(result.dEast).toBe(-100);
    expect(result.dNorth).toBe(0);
    expect(result.distance).toBe(100);
    expect(result.direction).toBe(270);
    expect(result.ratio).toBe(1);
  });

  it('computes a two-course closure vector without requiring a polygon', () => {
    const courses = [course('east', 90, 60), course('south', 180, 80)];
    const solved = solveBoundaryCourses({ x: 0, y: 0 }, courses);

    const result = computeBoundaryClosure({ x: 0, y: 0 }, courses, solved);

    expect(result.dEast).toBe(-60.00000000000001);
    expect(result.dNorth).toBe(80);
    expect(result.distance).toBe(100);
    expect(result.direction).toBe(323.13010235415595);
    expect(result.ratio).toBe(1.4);
  });

  it('returns null ratio when boundary perimeter is zero', () => {
    const courses = [course('zero-a', 0, 0), course('zero-b', 90, 0)];
    const solved = solvedFromPoints([POB, POB, { x: 1001, y: 5000 }]);

    const result = computeBoundaryClosure(POB, courses, solved);

    expect(result.distance).toBe(1);
    expect(result.boundaryLength).toBe(0);
    expect(result.totalLength).toBe(0);
    expect(result.direction).toBe(270);
    expect(result.ratio).toBeNull();
  });

  it('rejects non-finite input values', () => {
    const courses = [course('a', 0, 10)];
    const solved = solveBoundaryCourses(POB, courses);

    expect(() => computeBoundaryClosure({ x: Number.NaN, y: 0 }, courses, solved)).toThrow(/finite/);
    expect(() => computeBoundaryClosure(POB, [course('bad', Number.POSITIVE_INFINITY, 10)], solved)).toThrow(
      /finite/,
    );
    expect(() => computeBoundaryClosure(POB, [course('bad', 0, Number.NaN)], solved)).toThrow(/finite/);
    expect(() =>
      computeBoundaryClosure(POB, courses, solvedFromPoints([POB, { x: Number.NEGATIVE_INFINITY, y: 0 }])),
    ).toThrow(/finite/);
  });

  it('recomputes deterministically bit for bit', () => {
    const pob = { x: 123.456789, y: -987.654321 };
    const courses = [
      course('a', 12.25, 100.125),
      course('b', 204.75, 20.5, 'REFERENCE'),
      course('c', 89.999, 30.0001),
    ];
    const solved = solveBoundaryCourses(pob, courses);

    expect(computeBoundaryClosure(pob, courses, solved)).toEqual(computeBoundaryClosure(pob, courses, solved));
  });
});

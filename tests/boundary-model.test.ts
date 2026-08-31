import { describe, expect, it } from 'vitest';

import {
  addBoundaryCourse,
  boundaryCourseNumber,
  createBoundary,
  createBoundaryCourse,
  createBoundaryTie,
  editBoundaryCourse,
  formatBoundaryDistance,
  removeBoundaryCourse,
  setBoundaryDirectionMode,
  validateBoundary,
  validateBoundaryCourse,
  validateBoundaryTie,
} from '../src/core/boundary/model';
import type { BoundaryCourse, BoundaryCourseLabelMode } from '../src/core/boundary/types';

describe('boundary model', () => {
  it('constructs a boundary with page-owned defaults', () => {
    const boundary = createBoundary({ x: 10.5, y: 20.25 }, 'Lot 1');

    expect(boundary.id).toMatch(/^boundary-/);
    expect(boundary.name).toBe('Lot 1');
    expect(boundary.pobSheetPx).toEqual({ x: 10.5, y: 20.25 });
    expect(boundary.courses).toEqual([]);
    expect(boundary.directionMode).toBe('bearing');
    expect(boundary.labelMode).toBe('direction-distance');
    expect(boundary.visible).toBe(true);
    expect(boundary.colour).toBe('#e84f8a');
    expect(boundary.opacity).toBe(1);
    expect('worldPob' in boundary).toBe(false);
  });

  it('keeps the course label mode union closed to the supported data values', () => {
    const labelModes: BoundaryCourseLabelMode[] = [
      'none',
      'number',
      'direction',
      'distance',
      'direction-distance',
      'number-direction-distance',
    ];

    expect(labelModes).toEqual([
      'none',
      'number',
      'direction',
      'distance',
      'direction-distance',
      'number-direction-distance',
    ]);
  });

  it('adds, edits, and removes courses immutably while preserving ordering and unrelated ids', () => {
    const first = createBoundaryCourse(10, 100, 'BOUNDARY');
    const second = createBoundaryCourse(20, 200, 'REFERENCE');
    const original = createBoundary({ x: 1, y: 2 }, 'Parcel');
    const withCourses = addBoundaryCourse(addBoundaryCourse(original, first), second);
    const edited = editBoundaryCourse(withCourses, first.id, { distance: 100.123456789 });
    const removed = removeBoundaryCourse(edited, first.id);

    expect(original.courses).toEqual([]);
    expect(withCourses.courses.map((course) => course.id)).toEqual([first.id, second.id]);
    expect(edited).not.toBe(withCourses);
    expect(edited.courses[0]).toMatchObject({ id: first.id, distance: 100.123456789 });
    expect(edited.courses[1]).toBe(withCourses.courses[1]);
    expect(removed.courses.map((course) => course.id)).toEqual([second.id]);
  });

  it('rejects non-finite, negative, and zero distances', () => {
    expect(() => createBoundaryCourse(0, Number.POSITIVE_INFINITY, 'BOUNDARY')).toThrow(/distance/);
    expect(() => createBoundaryCourse(0, -1, 'BOUNDARY')).toThrow(/distance/);
    expect(() => createBoundaryCourse(0, 0, 'BOUNDARY')).toThrow(/distance/);
    expect(() => createBoundaryTie({ typeId: 'ip' }, 0, Number.NaN)).toThrow(/distance/);
  });

  it('rejects directions outside the canonical azimuth range', () => {
    expect(() => createBoundaryCourse(-0.1, 100, 'BOUNDARY')).toThrow(/north azimuth/);
    expect(() => createBoundaryCourse(360, 100, 'BOUNDARY')).toThrow(/north azimuth/);
    expect(() => createBoundaryTie({ typeId: 'ip' }, 360, 100)).toThrow(/north azimuth/);
  });

  it('rejects layer values outside the closed course layer union', () => {
    expect(() => validateBoundaryCourse({ id: 'c1', direction: 0, distance: 1, layer: 'CENTER' as never })).toThrow(
      /layer/,
    );
  });

  it('rejects non-finite POB sheet pixel components', () => {
    expect(() => createBoundary({ x: Number.NaN, y: 0 }, 'Bad POB')).toThrow(/POB/);
    expect(() => createBoundary({ x: 0, y: Number.NEGATIVE_INFINITY }, 'Bad POB')).toThrow(/POB/);
  });

  it('rejects a tie stored in courses when runtime data makes that possible', () => {
    const tie = createBoundaryTie({ typeId: 'brass-cap' }, 45, 25);
    const boundary = createBoundary({ x: 0, y: 0 }, 'Parcel');

    expect(() => validateBoundary({ ...boundary, courses: [tie as never] })).toThrow(/tie must not be stored/);
  });

  it('switches direction mode without changing stored course or tie directions', () => {
    const tie = createBoundaryTie({ typeId: 'found-pin' }, 355.123456789, 25);
    const first = createBoundaryCourse(12.3456789012345, 100, 'BOUNDARY');
    const second = createBoundaryCourse(275.0000000000001, 200, 'REFERENCE');
    const boundary = addBoundaryCourse(
      addBoundaryCourse(createBoundary({ x: 0, y: 0 }, 'Parcel', { tie }), first),
      second,
    );
    const before = {
      tie: boundary.tie?.direction,
      courses: boundary.courses.map((course) => course.direction),
    };

    const switched = setBoundaryDirectionMode(boundary, 'azimuth');

    expect(switched.directionMode).toBe('azimuth');
    expect(switched.tie?.direction).toBe(before.tie);
    expect(switched.courses.map((course) => course.direction)).toEqual(before.courses);
  });

  it('keeps ties separate from courses and course numbering', () => {
    const tie = createBoundaryTie({ typeId: 'found-pin' }, 180, 50);
    const first = createBoundaryCourse(90, 100, 'BOUNDARY');
    const second = createBoundaryCourse(180, 100, 'BOUNDARY');
    const boundary = addBoundaryCourse(
      addBoundaryCourse(createBoundary({ x: 0, y: 0 }, 'Parcel', { tie }), first),
      second,
    );

    expect(boundary.tie).toEqual(tie);
    expect(boundary.courses).toHaveLength(2);
    expect(boundaryCourseNumber(boundary, first.id)).toBe(1);
    expect(boundaryCourseNumber(boundary, second.id)).toBe(2);
    expect(boundaryCourseNumber(boundary, 'missing-tie-id')).toBeNull();
  });

  it('does not allow a tie layer to be set to BOUNDARY', () => {
    const tieWithLayer = { monument: { typeId: 'stone' }, direction: 0, distance: 10, layer: 'BOUNDARY' };

    expect(() => validateBoundaryTie(tieWithLayer)).toThrow(/fixed to REFERENCE/);
  });

  it('retains full Float64 distance precision through construction', () => {
    const precise = 150.12345678901235;
    const course = createBoundaryCourse(45, precise, 'BOUNDARY');

    expect(course.distance).toBe(precise);
    expect(course.distance).not.toBe(150.12);
  });

  it('formats distance display with configurable precision and retained trailing zeros', () => {
    expect(formatBoundaryDistance(150)).toBe('150.00');
    expect(formatBoundaryDistance(150.25, 3)).toBe('150.250');
  });

  it('attaches monuments at the POB, course end, and tie', () => {
    const pobMonument = { typeId: 'pob-pin', description: 'POB pin' };
    const courseMonument = { typeId: 'corner-pin', description: 'Corner pin' };
    const tieMonument = { typeId: 'brass-cap', description: 'Referenced monument' };
    const tie = createBoundaryTie(tieMonument, 270, 20);
    const course = createBoundaryCourse(90, 100, 'BOUNDARY', { monument: courseMonument });
    const boundary = addBoundaryCourse(createBoundary({ x: 5, y: 6 }, 'Parcel', { pobMonument, tie }), course);

    expect(boundary.pobMonument).toEqual(pobMonument);
    expect(boundary.courses[0]?.monument).toEqual(courseMonument);
    expect(boundary.tie?.monument).toEqual(tieMonument);
  });

  it('validates edited course patches before returning a new boundary', () => {
    const course = createBoundaryCourse(90, 100, 'BOUNDARY');
    const boundary = addBoundaryCourse(createBoundary({ x: 0, y: 0 }, 'Parcel'), course);

    expect(() => editBoundaryCourse(boundary, course.id, { layer: 'BAD' as never })).toThrow(/layer/);
  });

  it('keeps course ids stable when editing other courses', () => {
    const first = createBoundaryCourse(90, 100, 'BOUNDARY');
    const second = createBoundaryCourse(180, 200, 'BOUNDARY');
    const boundary = addBoundaryCourse(
      addBoundaryCourse(createBoundary({ x: 0, y: 0 }, 'Parcel'), first),
      second,
    );
    const edited = editBoundaryCourse(boundary, second.id, { distance: 250 });

    expect(edited.courses.map((course: BoundaryCourse) => course.id)).toEqual([first.id, second.id]);
    expect(edited.courses[0]).toBe(boundary.courses[0]);
  });
});

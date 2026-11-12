import { describe, expect, it } from 'vitest';

import {
  applyBoundaryBlockTransform,
  createBoundaryBlock,
  deriveBoundaryBlockLabels,
  hasBoundaryBlockScale,
  type BoundaryBlock,
  type BoundaryBlockInput,
} from '../src/core/boundary/block';

const BASE_INPUT: BoundaryBlockInput = {
  id: 'block-a',
  name: 'North tract block',
  points: [
    { x: 10, y: 20, z: 0 },
    { x: 13, y: 20, z: 0 },
    { x: 13, y: 24, z: 0 },
  ],
  segments: [
    { startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 3 },
    { startIndex: 1, endIndex: 2, layer: 'REFERENCE', courseId: 'c2', recordDirection: 0, recordDistance: 4 },
  ],
  basePoint: { x: 10, y: 20, z: 0 },
  monuments: [
    {
      pointIndex: 2,
      layer: 'BOUNDARY',
      typeId: 'iron-pin',
      description: 'Found iron pin',
    },
  ],
  labelMode: 'direction-distance',
  directionMode: 'bearing',
  visible: true,
  colour: '#ffcc00',
  opacity: 0.75,
  note: 'Created from North tract for user reference only',
};

function blockWith(transform: BoundaryBlock['transform']): BoundaryBlock {
  return createBoundaryBlock({ ...BASE_INPUT, transform });
}

describe('boundary block contract', () => {
  it('creates an independent block with identity transform by default', () => {
    const block = createBoundaryBlock(BASE_INPUT);

    expect(block).toEqual({
      ...BASE_INPUT,
      labels: [
        { text: 'E  3.00', segmentIndex: 0 },
        { text: 'N  4.00', segmentIndex: 1 },
      ],
      transform: {
        translation: { x: 0, y: 0, z: 0 },
        rotationDeg: 0,
        scale: 1,
      },
    });
    expect(block).not.toBe(BASE_INPUT);
    expect(block.points).not.toBe(BASE_INPUT.points);
    expect(block.segments).not.toBe(BASE_INPUT.segments);
    expect(block.monuments).not.toBe(BASE_INPUT.monuments);
    expect(block.labels).not.toBe(BASE_INPUT.labels);
  });

  it('identity transform returns generated points unchanged bit for bit', () => {
    const block = createBoundaryBlock(BASE_INPUT);

    expect(applyBoundaryBlockTransform(block)).toEqual(block);
    expect(block.points).toEqual(BASE_INPUT.points);
  });

  it('applies translation only by a known offset', () => {
    const block = blockWith({ translation: { x: 5, y: -3, z: 7 }, rotationDeg: 0, scale: 1 });

    expect(applyBoundaryBlockTransform(block).points).toEqual([
      { x: 15, y: 17, z: 7 },
      { x: 18, y: 17, z: 7 },
      { x: 18, y: 21, z: 7 },
    ]);
    expect(block.points).toEqual(BASE_INPUT.points);
  });

  it('rotates 90 degrees about a non-origin base point and leaves the base point fixed', () => {
    const block = blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 90, scale: 1 });

    expect(applyBoundaryBlockTransform(block).points).toEqual([
      { x: 10, y: 20, z: 0 },
      { x: 10, y: 23, z: 0 },
      { x: 6, y: 23, z: 0 },
    ]);
  });

  it('scales 2x about a non-origin base point and leaves the base point fixed', () => {
    const block = blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 2 });
    const transformed = applyBoundaryBlockTransform(block).points;

    expect(transformed).toEqual([
      { x: 10, y: 20, z: 0 },
      { x: 16, y: 20, z: 0 },
      { x: 16, y: 28, z: 0 },
    ]);
    expect(Math.hypot(transformed[1]!.x - transformed[0]!.x, transformed[1]!.y - transformed[0]!.y)).toBe(6);
    expect(Math.hypot(transformed[2]!.x - transformed[1]!.x, transformed[2]!.y - transformed[1]!.y)).toBe(8);
  });

  it('composes scale, then rotation about the base point, then translation', () => {
    const block = blockWith({ translation: { x: 5, y: -3, z: 7 }, rotationDeg: 90, scale: 2 });

    expect(applyBoundaryBlockTransform(block).points).toEqual([
      { x: 15, y: 17, z: 7 },
      { x: 15, y: 23, z: 7 },
      { x: 7, y: 23, z: 7 },
    ]);
  });

  it('rotation of 0 and 360 both return the input geometry values', () => {
    const zero = blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1 });
    const full = blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 360, scale: 1 });

    expect(applyBoundaryBlockTransform(zero).points).toEqual(BASE_INPUT.points);
    expect(applyBoundaryBlockTransform(full).points).toEqual(BASE_INPUT.points);
  });

  it('reports whether the transform changes scale', () => {
    expect(hasBoundaryBlockScale({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1 })).toBe(false);
    expect(hasBoundaryBlockScale({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1.25 })).toBe(true);
  });

  it('rejects zero and non-finite scale values', () => {
    expect(() => blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 0 })).toThrow(/scale/);
    expect(() => blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: Number.NaN })).toThrow(
      /scale/,
    );
    expect(() =>
      hasBoundaryBlockScale({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: Number.POSITIVE_INFINITY }),
    ).toThrow(/scale/);
  });

  it('derives labels from record values and does not change them when a block is scaled', () => {
    const block = blockWith({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 2 });

    expect(applyBoundaryBlockTransform(block).points[1]).toEqual({ x: 16, y: 20, z: 0 });
    expect(block.labels).toEqual([
      { text: 'E  3.00', segmentIndex: 0 },
      { text: 'N  4.00', segmentIndex: 1 },
    ]);
    expect(applyBoundaryBlockTransform(block).labels).toEqual(block.labels);
  });

  it('changes derived label text when the block label style changes', () => {
    const block = createBoundaryBlock(BASE_INPUT);

    expect(deriveBoundaryBlockLabels({ ...block, labelMode: 'distance' })).toEqual([
      { text: '3.00', segmentIndex: 0 },
      { text: '4.00', segmentIndex: 1 },
    ]);
    expect(deriveBoundaryBlockLabels({ ...block, directionMode: 'azimuth' })).toEqual([
      { text: '90.0  3.00', segmentIndex: 0 },
      { text: '0.0  4.00', segmentIndex: 1 },
    ]);
  });

  it('keeps tie record values on the segment but never numbers or labels the tie', () => {
    const block = createBoundaryBlock({
      ...BASE_INPUT,
      points: [...BASE_INPUT.points, { x: 9, y: 19, z: 0 }],
      segments: [
        ...BASE_INPUT.segments,
        { startIndex: 3, endIndex: 0, layer: 'REFERENCE', recordDirection: 270, recordDistance: 12.5 },
      ],
    });

    expect(block.segments[2]).toEqual({
      startIndex: 3,
      endIndex: 0,
      layer: 'REFERENCE',
      recordDirection: 270,
      recordDistance: 12.5,
    });
    expect(block.labels).toHaveLength(2);
    expect(block.labels.map((label) => label.segmentIndex)).toEqual([0, 1]);
  });

  it('is independent from the object used to build it', () => {
    const input = structuredClone(BASE_INPUT);
    const block = createBoundaryBlock(input);

    input.points[0]!.x = 999;
    input.segments[0]!.startIndex = 2;
    input.basePoint.x = 999;
    input.monuments[0]!.pointIndex = 1;
    input.monuments[0]!.description = 'Changed';
    input.labelMode = 'distance';

    expect(block.points[0]).toEqual({ x: 10, y: 20, z: 0 });
    expect(block.segments[0]).toEqual({
      startIndex: 0,
      endIndex: 1,
      layer: 'BOUNDARY',
      courseId: 'c1',
      recordDirection: 90,
      recordDistance: 3,
    });
    expect(block.basePoint).toEqual({ x: 10, y: 20, z: 0 });
    expect(block.monuments[0]).toEqual({
      pointIndex: 2,
      layer: 'BOUNDARY',
      typeId: 'iron-pin',
      description: 'Found iron pin',
    });
    expect(block.labels[0]).toEqual({ text: 'E  3.00', segmentIndex: 0 });
  });

  it('creates separate blocks with distinct caller-supplied ids from identical source values', () => {
    const first = createBoundaryBlock({ ...BASE_INPUT, id: 'block-1' });
    const second = createBoundaryBlock({ ...BASE_INPUT, id: 'block-2' });

    expect(first).not.toBe(second);
    expect(first.points).not.toBe(second.points);
    expect(first.segments).not.toBe(second.segments);
    expect(first.id).toBe('block-1');
    expect(second.id).toBe('block-2');
  });

  it('recomputes deterministically bit for bit', () => {
    const block = blockWith({ translation: { x: 1.25, y: -2.5, z: 0 }, rotationDeg: 45, scale: 1.5 });

    expect(applyBoundaryBlockTransform(block)).toEqual(applyBoundaryBlockTransform(block));
  });

  it('transforms only points and basePoint while index arrays stay byte-identical', () => {
    const block = blockWith({ translation: { x: 5, y: -3, z: 7 }, rotationDeg: 90, scale: 2 });
    const transformed = applyBoundaryBlockTransform(block);

    expect(transformed.points).not.toEqual(block.points);
    expect(transformed.basePoint).toEqual({ x: 15, y: 17, z: 7 });
    expect(transformed.segments).toEqual(block.segments);
    expect(transformed.monuments).toEqual(block.monuments);
    expect(transformed.labels).toEqual(block.labels);
  });
});

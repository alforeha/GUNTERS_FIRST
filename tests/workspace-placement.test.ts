import { describe, expect, it } from 'vitest';

import { applyBoundaryBlockTransform, createBoundaryBlock, type BoundaryBlockInput } from '../src/core/boundary/block';
import { applyPlacementToBoundaryBlock, solveWorkspacePlacement, type SolvedPlacement } from '../src/core/workspace/placement';

const BLOCK_INPUT: BoundaryBlockInput = {
  id: 'placement-block',
  name: 'Placement block',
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
  monuments: [{ pointIndex: 2, layer: 'BOUNDARY', typeId: 'pin', description: 'Found pin' }],
  labelMode: 'direction-distance',
  directionMode: 'bearing',
  visible: true,
  colour: '#00ffaa',
  opacity: 0.8,
};

function pdfAnchorFromSolved(currentAnchor: { x: number; y: number; z: number }, solved: SolvedPlacement) {
  return {
    x: currentAnchor.x + solved.translation.x,
    y: currentAnchor.y + solved.translation.y,
    z: currentAnchor.z + solved.translation.z,
  };
}

describe('workspace placement solve', () => {
  it('reproduces the current PDF one-pair anchor solve with relative layout fallback', () => {
    const currentAnchor = { x: 3_510_000, y: 1_572_000, z: 0 };
    const solved = solveWorkspacePlacement(
      [
        {
          source: { x: 3_510_020.25, y: 1_571_985.75, z: 0 },
          target: { x: 3_510_100.5, y: 1_572_040.25, z: 0 },
        },
      ],
      currentAnchor,
    );

    expect(solved).toEqual({
      translation: { x: 80.25, y: 54.5, z: 0 },
      rotationDeg: 0,
      scale: 1,
      residual: 0,
    });
    expect(pdfAnchorFromSolved(currentAnchor, solved)).toEqual({ x: 3_510_080.25, y: 1_572_054.5, z: 0 });
  });

  it('reproduces the current PDF one-pair anchor solve with a current group position', () => {
    const currentAnchor = { x: 3_510_005, y: 1_572_007.5, z: 0 };
    const solved = solveWorkspacePlacement(
      [
        {
          source: { x: 3_510_025.125, y: 1_572_010.25, z: 0 },
          target: { x: 3_510_018.625, y: 1_572_099.75, z: 0 },
        },
      ],
      currentAnchor,
    );

    expect(solved).toEqual({
      translation: { x: -6.5, y: 89.5, z: 0 },
      rotationDeg: 0,
      scale: 1,
      residual: 0,
    });
    expect(pdfAnchorFromSolved(currentAnchor, solved)).toEqual({ x: 3_509_998.5, y: 1_572_097, z: 0 });
  });

  it('solves one pair as translation only', () => {
    expect(
      solveWorkspacePlacement(
        [{ source: { x: 13, y: 20, z: 0 }, target: { x: 15, y: 17, z: 7 } }],
        { x: 10, y: 20, z: 0 },
      ),
    ).toEqual({
      translation: { x: 2, y: -3, z: 7 },
      rotationDeg: 0,
      scale: 1,
      residual: 0,
    });
  });

  it('solves two pairs as translation and a clean 90 degree rotation about a non-origin pivot', () => {
    expect(
      solveWorkspacePlacement(
        [
          { source: { x: 13, y: 20, z: 0 }, target: { x: 15, y: 20, z: 7 } },
          { source: { x: 13, y: 24, z: 0 }, target: { x: 11, y: 20, z: 7 } },
        ],
        { x: 10, y: 20, z: 0 },
      ),
    ).toEqual({
      translation: { x: 5, y: -3, z: 7 },
      rotationDeg: 90,
      scale: 1,
      residual: 0,
    });
  });

  it('solves scale from the two-pair distance ratio when requested', () => {
    expect(
      solveWorkspacePlacement(
        [
          { source: { x: 10, y: 20, z: 0 }, target: { x: 100, y: 200, z: 0 } },
          { source: { x: 12, y: 20, z: 0 }, target: { x: 105.19615242270663, y: 203, z: 0 } },
        ],
        { x: 10, y: 20, z: 0 },
        { solveScale: true },
      ),
    ).toEqual({
      translation: { x: 90, y: 180, z: 0 },
      rotationDeg: 29.999999999999996,
      scale: 3,
      residual: 0,
    });
  });

  it('keeps scale exactly 1 when scale solving is off', () => {
    const solved = solveWorkspacePlacement(
      [
        { source: { x: 10, y: 20, z: 0 }, target: { x: 100, y: 200, z: 0 } },
        { source: { x: 12, y: 20, z: 0 }, target: { x: 105.19615242270663, y: 203, z: 0 } },
      ],
      { x: 10, y: 20, z: 0 },
    );

    expect(solved.scale).toBe(1);
    expect(solved.rotationDeg).toBe(29.999999999999996);
  });

  it('reports residual for a perfect fit and an imperfect fit', () => {
    expect(
      solveWorkspacePlacement(
        [
          { source: { x: 10, y: 20, z: 0 }, target: { x: 10, y: 20, z: 0 } },
          { source: { x: 12, y: 20, z: 0 }, target: { x: 12, y: 20, z: 0 } },
        ],
        { x: 10, y: 20, z: 0 },
      ).residual,
    ).toBe(0);
    expect(
      solveWorkspacePlacement(
        [
          { source: { x: 10, y: 20, z: 0 }, target: { x: 10, y: 20, z: 0 } },
          { source: { x: 12, y: 20, z: 0 }, target: { x: 12, y: 20, z: 0 } },
          { source: { x: 14, y: 20, z: 0 }, target: { x: 15, y: 20, z: 0 } },
        ],
        { x: 10, y: 20, z: 0 },
      ).residual,
    ).toBe(0.5773502691896257);
  });

  it('handles degenerate inputs without creating non-finite transform values', () => {
    expect(solveWorkspacePlacement([], { x: 10, y: 20, z: 0 })).toEqual({
      translation: { x: 0, y: 0, z: 0 },
      rotationDeg: 0,
      scale: 1,
      residual: null,
    });
    expect(
      solveWorkspacePlacement(
        [
          { source: { x: 1, y: 1, z: 0 }, target: { x: 5, y: 6, z: 0 } },
          { source: { x: 1, y: 1, z: 0 }, target: { x: 9, y: 10, z: 0 } },
        ],
        { x: 0, y: 0, z: 0 },
        { solveScale: true },
      ),
    ).toEqual({
      translation: { x: 4, y: 5, z: 0 },
      rotationDeg: 0,
      scale: 1,
      residual: 4,
    });
  });

  it('applies a placement to a block without mutating indexed geometry metadata', () => {
    const block = createBoundaryBlock(BLOCK_INPUT);
    const originalPoints = JSON.stringify(block.points);
    const originalSegments = JSON.stringify(block.segments);
    const originalMonuments = JSON.stringify(block.monuments);
    const originalLabels = JSON.stringify(block.labels);
    const placed = applyPlacementToBoundaryBlock(block, {
      translation: { x: 5, y: -3, z: 7 },
      rotationDeg: 90,
      scale: 2,
      residual: 0,
    });

    expect(placed).not.toBe(block);
    expect(JSON.stringify(placed.points)).toBe(originalPoints);
    expect(JSON.stringify(placed.segments)).toBe(originalSegments);
    expect(JSON.stringify(placed.monuments)).toBe(originalMonuments);
    expect(JSON.stringify(placed.labels)).toBe(originalLabels);
    expect(placed.labelMode).toBe(block.labelMode);
    expect(placed.directionMode).toBe(block.directionMode);
    expect(block.transform).toEqual({ translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1 });
    expect(placed.transform).toEqual({ translation: { x: 5, y: -3, z: 7 }, rotationDeg: 90, scale: 2 });
  });

  it('produces final block coordinates that match the boundary block transform order', () => {
    const placed = applyPlacementToBoundaryBlock(createBoundaryBlock(BLOCK_INPUT), {
      translation: { x: 5, y: -3, z: 7 },
      rotationDeg: 90,
      scale: 2,
      residual: 0,
    });

    expect(applyBoundaryBlockTransform(placed).points).toEqual([
      { x: 15, y: 17, z: 7 },
      { x: 15, y: 23, z: 7 },
      { x: 7, y: 23, z: 7 },
    ]);
  });
});

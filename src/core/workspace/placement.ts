import type { BoundaryBlock } from '../boundary/block';

export interface PlacementPoint3 {
  x: number;
  y: number;
  z: number;
}

export interface PlacementPointPair {
  source: PlacementPoint3;
  target: PlacementPoint3;
}

export interface SolvedPlacement {
  translation: PlacementPoint3;
  rotationDeg: number;
  scale: number;
  residual: number | null;
}

export interface SolvePlacementOptions {
  solveScale?: boolean;
}

export function solveWorkspacePlacement(
  pairs: readonly PlacementPointPair[],
  pivot: PlacementPoint3,
  options: SolvePlacementOptions = {},
): SolvedPlacement {
  if (pairs.length === 0) {
    return {
      translation: { x: 0, y: 0, z: 0 },
      rotationDeg: 0,
      scale: 1,
      residual: null,
    };
  }

  const first = pairs[0]!;
  let rotationDeg = 0;
  let scale = 1;

  if (pairs.length >= 2) {
    const second = pairs[1]!;
    const sourceDx = second.source.x - first.source.x;
    const sourceDy = second.source.y - first.source.y;
    const targetDx = second.target.x - first.target.x;
    const targetDy = second.target.y - first.target.y;
    const sourceDistance = Math.hypot(sourceDx, sourceDy);

    if (sourceDistance !== 0) {
      rotationDeg = ((Math.atan2(targetDy, targetDx) - Math.atan2(sourceDy, sourceDx)) * 180) / Math.PI;
      if (options.solveScale === true) {
        scale = Math.hypot(targetDx, targetDy) / sourceDistance;
      }
    }
  }

  const transformedFirst = transformPlacementPoint(first.source, pivot, rotationDeg, scale, { x: 0, y: 0, z: 0 });
  const translation = {
    x: first.target.x - transformedFirst.x,
    y: first.target.y - transformedFirst.y,
    z: first.target.z - transformedFirst.z,
  };

  return {
    translation,
    rotationDeg,
    scale,
    residual: residualForPlacement(pairs, pivot, rotationDeg, scale, translation),
  };
}

export function applyPlacementToBoundaryBlock(block: BoundaryBlock, placement: SolvedPlacement): BoundaryBlock {
  return {
    ...block,
    points: block.points.map((point) => ({ ...point })),
    segments: block.segments.map((segment) => ({ ...segment })),
    basePoint: { ...block.basePoint },
    monuments: block.monuments.map((monument) => ({ ...monument })),
    labels: block.labels.map((label) => ({ ...label })),
    transform: {
      translation: { ...placement.translation },
      rotationDeg: placement.rotationDeg,
      scale: placement.scale,
    },
  };
}

function residualForPlacement(
  pairs: readonly PlacementPointPair[],
  pivot: PlacementPoint3,
  rotationDeg: number,
  scale: number,
  translation: PlacementPoint3,
): number {
  let sumSquares = 0;
  for (const pair of pairs) {
    const transformed = transformPlacementPoint(pair.source, pivot, rotationDeg, scale, translation);
    const dx = pair.target.x - transformed.x;
    const dy = pair.target.y - transformed.y;
    const dz = pair.target.z - transformed.z;
    sumSquares += dx * dx + dy * dy + dz * dz;
  }
  return Math.sqrt(sumSquares / pairs.length);
}

function transformPlacementPoint(
  point: PlacementPoint3,
  pivot: PlacementPoint3,
  rotationDeg: number,
  scale: number,
  translation: PlacementPoint3,
): PlacementPoint3 {
  const radians = (rotationDeg * Math.PI) / 180;
  const cos = rotationDeg === 0 ? 1 : Math.cos(radians);
  const sin = rotationDeg === 0 ? 0 : Math.sin(radians);
  const scaledX = scale * (point.x - pivot.x);
  const scaledY = scale * (point.y - pivot.y);
  const scaledZ = scale * (point.z - pivot.z);

  return {
    x: pivot.x + cos * scaledX - sin * scaledY + translation.x,
    y: pivot.y + sin * scaledX + cos * scaledY + translation.y,
    z: pivot.z + scaledZ + translation.z,
  };
}

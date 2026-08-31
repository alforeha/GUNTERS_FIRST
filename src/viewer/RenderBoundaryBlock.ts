import * as THREE from 'three';
import {
  applyBoundaryBlockTransform,
  type BoundaryBlock,
  type TransformedBoundaryBlockPoint,
} from '../core/boundary/block';
import type { BoundaryCourseLayer } from '../core/boundary/types';
import type { Vec3 } from './geometry';

const REFERENCE_COLOR = '#53c7c0';
const MONUMENT_SIZE_PX = 7;

function layerColor(layer: BoundaryCourseLayer, blockColor: string): string {
  return layer === 'BOUNDARY' ? blockColor : REFERENCE_COLOR;
}

function rebasePoint(point: TransformedBoundaryBlockPoint, origin: Vec3): [number, number, number] {
  return [point.x - origin[0], point.y - origin[1], point.z - origin[2]];
}

export function boundaryBlockWorldBounds(block: BoundaryBlock): THREE.Box3 {
  const transformed = applyBoundaryBlockTransform(block);
  const bounds = new THREE.Box3();
  for (const point of transformed.points) {
    bounds.expandByPoint(new THREE.Vector3(point.x, point.y, point.z));
  }
  return bounds;
}

export class RenderBoundaryBlock {
  readonly handle: string;
  readonly group = new THREE.Group();

  private block: BoundaryBlock;
  private origin: Vec3;
  private boundsBox = new THREE.Box3();
  private disposables: { dispose(): void }[] = [];

  constructor(handle: string, block: BoundaryBlock, origin: Vec3) {
    this.handle = handle;
    this.block = block;
    this.origin = origin;
    this.group.name = `boundary-block:${handle}`;
    this.rebuildObjects();
  }

  get sourceBlock(): BoundaryBlock {
    return this.block;
  }

  get bounds(): THREE.Box3 {
    return this.boundsBox.clone();
  }

  setOrigin(origin: Vec3): void {
    this.origin = origin;
    this.rebuildObjects();
  }

  updateBlock(block: BoundaryBlock): void {
    this.block = block;
    this.rebuildObjects();
  }

  setVisibility(visible: boolean): void {
    this.block = { ...this.block, visible };
    this.group.visible = visible;
  }

  dispose(): void {
    this.clearObjects();
    this.group.removeFromParent();
  }

  private rebuildObjects(): void {
    this.clearObjects();
    const transformed = applyBoundaryBlockTransform(this.block);
    this.group.visible = transformed.visible;
    this.boundsBox = new THREE.Box3();

    for (const segment of transformed.segments) {
      const start = transformed.points[segment.startIndex];
      const end = transformed.points[segment.endIndex];
      if (!start || !end) continue;
      const startLocal = rebasePoint(start, this.origin);
      const endLocal = rebasePoint(end, this.origin);
      const positions = new Float32Array([...startLocal, ...endLocal]);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const material = new THREE.LineBasicMaterial({
        color: layerColor(segment.layer, transformed.colour),
        opacity: transformed.opacity,
        transparent: transformed.opacity < 1,
      });
      const line = new THREE.LineSegments(geometry, material);
      line.name = `boundary-block-segment:${this.handle}:${segment.layer}`;
      this.group.add(line);
      this.disposables.push(geometry, material);
      this.boundsBox.expandByPoint(new THREE.Vector3(...startLocal));
      this.boundsBox.expandByPoint(new THREE.Vector3(...endLocal));
    }

    for (const monument of transformed.monuments) {
      const point = transformed.points[monument.pointIndex];
      if (!point) continue;
      const local = rebasePoint(point, this.origin);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(local), 3));
      const material = new THREE.PointsMaterial({
        color: layerColor(monument.layer, transformed.colour),
        opacity: transformed.opacity,
        transparent: transformed.opacity < 1,
        size: MONUMENT_SIZE_PX,
        sizeAttenuation: false,
      });
      const points = new THREE.Points(geometry, material);
      points.name = `boundary-block-monument:${this.handle}:${monument.layer}`;
      this.group.add(points);
      this.disposables.push(geometry, material);
      this.boundsBox.expandByPoint(new THREE.Vector3(...local));
    }
  }

  private clearObjects(): void {
    for (const disposable of this.disposables) disposable.dispose();
    this.disposables = [];
    this.group.clear();
  }
}

import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { BoundaryBlock } from '../core/boundary/block';
import { RenderBoundaryBlock } from './RenderBoundaryBlock';

function block(overrides: Partial<BoundaryBlock> = {}): BoundaryBlock {
  return {
    id: 'bb-1',
    name: 'Boundary Block',
    points: [
      { x: 3_510_094.125, y: 1_572_030.5, z: 0 },
      { x: 3_510_119.125, y: 1_572_030.5, z: 0 },
      { x: 3_510_119.125, y: 1_572_060.5, z: 0 },
    ],
    segments: [
      { startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 25 },
      { startIndex: 1, endIndex: 2, layer: 'REFERENCE', courseId: 'c2', recordDirection: 0, recordDistance: 30 },
    ],
    basePoint: { x: 3_510_094.125, y: 1_572_030.5, z: 0 },
    monuments: [
      { pointIndex: 0, layer: 'BOUNDARY', typeId: 'pin' },
      { pointIndex: 2, layer: 'REFERENCE', typeId: 'cap' },
    ],
    labelMode: 'none',
    directionMode: 'bearing',
    labels: [],
    transform: { translation: { x: 0, y: 0, z: 0 }, rotationDeg: 0, scale: 1 },
    visible: true,
    colour: '#e84f8a',
    opacity: 0.75,
    ...overrides,
  };
}

function lineObjects(render: RenderBoundaryBlock): THREE.LineSegments[] {
  return render.group.children.filter((child): child is THREE.LineSegments => child instanceof THREE.LineSegments);
}

function pointObjects(render: RenderBoundaryBlock): THREE.Points[] {
  return render.group.children.filter((child): child is THREE.Points => child instanceof THREE.Points);
}

function positions(object: THREE.Object3D): number[] {
  const geometry = (object as THREE.LineSegments | THREE.Points).geometry;
  const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
  return Array.from(attr.array as Float32Array);
}

function expectCloseArray(actual: number[], expected: number[]): void {
  expect(actual).toHaveLength(expected.length);
  for (let i = 0; i < actual.length; i += 1) {
    expect(actual[i]).toBeCloseTo(expected[i]!, 6);
  }
}

describe('RenderBoundaryBlock', () => {
  it('rebases absolute survey coordinates before they enter geometry buffers', () => {
    const render = new RenderBoundaryBlock('bb-1', block(), [3_510_000, 1_572_000, 10]);

    expectCloseArray(positions(lineObjects(render)[0]!), [
      94.125, 30.5, -10,
      119.125, 30.5, -10,
    ]);
    expect(render.sourceBlock.points[0]).toEqual({ x: 3_510_094.125, y: 1_572_030.5, z: 0 });

    render.dispose();
  });

  it('applies block transform before rebasing to scene coordinates', () => {
    const render = new RenderBoundaryBlock(
      'bb-1',
      block({
        points: [
          { x: 3_510_100, y: 1_572_010, z: 0 },
          { x: 3_510_110, y: 1_572_010, z: 0 },
        ],
        segments: [{ startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 10 }],
        basePoint: { x: 3_510_100, y: 1_572_010, z: 0 },
        monuments: [],
        transform: { translation: { x: 5, y: 7, z: 3 }, rotationDeg: 90, scale: 2 },
      }),
      [3_510_000, 1_572_000, 0],
    );

    expectCloseArray(positions(lineObjects(render)[0]!), [
      105, 17, 3,
      105, 37, 3,
    ]);

    render.dispose();
  });

  it('rebases to a new origin without mutating stored absolute coordinates', () => {
    const source = block();
    const render = new RenderBoundaryBlock('bb-1', source, [3_510_000, 1_572_000, 0]);

    render.setOrigin([3_510_050, 1_572_020, 0]);

    expectCloseArray(positions(lineObjects(render)[0]!), [
      44.125, 10.5, 0,
      69.125, 10.5, 0,
    ]);
    expect(source.points[0]).toEqual({ x: 3_510_094.125, y: 1_572_030.5, z: 0 });

    render.dispose();
  });

  it('draws one line per segment and one point per monument', () => {
    const render = new RenderBoundaryBlock('bb-1', block(), [3_510_000, 1_572_000, 0]);

    expect(lineObjects(render)).toHaveLength(2);
    expect(pointObjects(render)).toHaveLength(2);
    expect(positions(pointObjects(render)[0]!)).toHaveLength(3);
    expect(positions(pointObjects(render)[1]!)).toHaveLength(3);

    render.dispose();
  });

  it('uses distinct colors for boundary and reference layers', () => {
    const render = new RenderBoundaryBlock('bb-1', block({ colour: '#ff0000' }), [3_510_000, 1_572_000, 0]);
    const boundaryMaterial = lineObjects(render)[0]!.material as THREE.LineBasicMaterial;
    const referenceMaterial = lineObjects(render)[1]!.material as THREE.LineBasicMaterial;

    expect(`#${boundaryMaterial.color.getHexString()}`).toBe('#ff0000');
    expect(referenceMaterial.color.getHexString()).not.toBe(boundaryMaterial.color.getHexString());
    expect(boundaryMaterial.opacity).toBe(0.75);
    expect(referenceMaterial.opacity).toBe(0.75);

    render.dispose();
  });

  it('toggles group visibility', () => {
    const render = new RenderBoundaryBlock('bb-1', block(), [3_510_000, 1_572_000, 0]);

    render.setVisibility(false);
    expect(render.group.visible).toBe(false);

    render.setVisibility(true);
    expect(render.group.visible).toBe(true);

    render.dispose();
  });

  it('disposes geometries and materials on removal', () => {
    const render = new RenderBoundaryBlock('bb-1', block(), [3_510_000, 1_572_000, 0]);
    const objects = [...lineObjects(render), ...pointObjects(render)];
    const geometrySpies = objects.map((object) => vi.spyOn(object.geometry, 'dispose'));
    const materialSpies = objects.map((object) => vi.spyOn(object.material as THREE.Material, 'dispose'));

    render.dispose();

    for (const spy of geometrySpies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of materialSpies) expect(spy).toHaveBeenCalledTimes(1);
    expect(render.group.children).toHaveLength(0);
  });
});

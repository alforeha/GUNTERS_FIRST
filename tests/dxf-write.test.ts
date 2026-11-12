import { describe, expect, it } from 'vitest';

import { createBoundaryBlock, type BoundaryBlockInput } from '../src/core/boundary/block';
import { parseDxf } from '../src/core/dxf/parse';
import { formatDxfNumber, writeBoundaryBlocksDxf } from '../src/core/dxf/write';

const CRLF = '\r\n';

function blockInput(overrides: Partial<BoundaryBlockInput> = {}): BoundaryBlockInput {
  return {
    id: 'block-a',
    name: 'Parcel A',
    points: [
      { x: 10, y: 20, z: 0 },
      { x: 110, y: 20, z: 0 },
      { x: 110, y: 70, z: 0 },
      { x: 5, y: 15, z: 0 },
    ],
    segments: [
      { startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 100 },
      { startIndex: 1, endIndex: 2, layer: 'BOUNDARY', courseId: 'c2', recordDirection: 0, recordDistance: 50 },
      { startIndex: 3, endIndex: 0, layer: 'REFERENCE', recordDirection: 225, recordDistance: 7.0710678118654755 },
    ],
    basePoint: { x: 10, y: 20, z: 0 },
    monuments: [
      { pointIndex: 0, layer: 'BOUNDARY', typeId: 'pob-pin', description: 'POB monument' },
      { pointIndex: 2, layer: 'BOUNDARY', typeId: 'corner-pin' },
      { pointIndex: 3, layer: 'REFERENCE', typeId: 'tie-cap' },
    ],
    labelMode: 'direction-distance',
    directionMode: 'bearing',
    visible: true,
    colour: '#ff00ff',
    opacity: 0.5,
    note: 'Do not export note',
    ...overrides,
  };
}

function linesOf(dxf: string): string[] {
  return dxf.endsWith(CRLF) ? dxf.slice(0, -CRLF.length).split(CRLF) : dxf.split(CRLF);
}

function expectEntity(lines: string[], start: number, expected: string[]): void {
  expect(lines.slice(start, start + expected.length)).toEqual(expected);
}

function expectCodeValue(lines: string[], code: string, value: string): number {
  const index = lines.findIndex((line, i) => line === code && lines[i + 1] === value);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

describe('writeBoundaryBlocksDxf', () => {
  it('writes exact R12 header, tables, one LINE, one POINT, and CRLF line endings', () => {
    const block = createBoundaryBlock(blockInput());
    const dxf = writeBoundaryBlocksDxf(block);
    const lines = linesOf(dxf);

    expect(dxf).toContain(CRLF);
    expect(dxf).not.toMatch(/(?<!\r)\n/);
    expect(dxf).not.toMatch(/\r(?!\n)/);
    expect(lines.slice(0, 34)).toEqual([
      '0',
      'SECTION',
      '2',
      'HEADER',
      '9',
      '$ACADVER',
      '1',
      'AC1009',
      '9',
      '$EXTMIN',
      '10',
      '5',
      '20',
      '15',
      '30',
      '0',
      '9',
      '$EXTMAX',
      '10',
      '110',
      '20',
      '70',
      '30',
      '0',
      '0',
      'ENDSEC',
      '0',
      'SECTION',
      '2',
      'TABLES',
      '0',
      'TABLE',
      '2',
      'LTYPE',
    ]);
    expect(lines.slice(34, 92)).toEqual([
      '70',
      '1',
      '0',
      'LTYPE',
      '2',
      'CONTINUOUS',
      '70',
      '0',
      '3',
      'Solid line',
      '72',
      '65',
      '73',
      '0',
      '40',
      '0',
      '0',
      'ENDTAB',
      '0',
      'TABLE',
      '2',
      'LAYER',
      '70',
      '3',
      '0',
      'LAYER',
      '2',
      '0',
      '70',
      '0',
      '62',
      '7',
      '6',
      'CONTINUOUS',
      '0',
      'LAYER',
      '2',
      'BOUNDARY',
      '70',
      '0',
      '62',
      '7',
      '6',
      'CONTINUOUS',
      '0',
      'LAYER',
      '2',
      'REFERENCE',
      '70',
      '0',
      '62',
      '3',
      '6',
      'CONTINUOUS',
      '0',
      'ENDTAB',
      '0',
      'ENDSEC',
    ]);
    const firstLine = expectCodeValue(lines, '0', 'LINE');
    expectEntity(lines, firstLine, [
      '0',
      'LINE',
      '8',
      'BOUNDARY',
      '10',
      '10',
      '20',
      '20',
      '30',
      '0',
      '11',
      '110',
      '21',
      '20',
      '31',
      '0',
    ]);
    const firstPoint = expectCodeValue(lines, '0', 'POINT');
    expectEntity(lines, firstPoint, [
      '0',
      'POINT',
      '8',
      'BOUNDARY',
      '10',
      '10',
      '20',
      '20',
      '30',
      '0',
    ]);
  });

  it('round-trips through the DXF parser with matching coordinates and layers', () => {
    const block = createBoundaryBlock(blockInput());
    const parsed = parseDxf(writeBoundaryBlocksDxf(block), { fileName: 'boundary-blocks.dxf' });

    expect(parsed.meta.formatVersion).toBe('AC1009');
    expect(parsed.layers.map((layer) => layer.name).sort()).toEqual(['BOUNDARY', 'REFERENCE']);
    expect(parsed.entities).toHaveLength(3);
    expect(parsed.points).toHaveLength(3);
    expect(parsed.entities[0]!.layer).toBe('BOUNDARY');
    expect(Array.from(parsed.entities[0]!.pts)).toEqual([10, 20, 0, 110, 20, 0]);
    expect(parsed.entities[2]!.layer).toBe('REFERENCE');
    expect(Array.from(parsed.entities[2]!.pts)).toEqual([5, 15, 0, 10, 20, 0]);
    expect(parsed.points.map((point) => point.layer)).toEqual(['BOUNDARY', 'BOUNDARY', 'REFERENCE']);
    expect(parsed.points.map((point) => [point.x, point.y, point.z])).toEqual([
      [10, 20, 0],
      [110, 70, 0],
      [5, 15, 0],
    ]);
  });

  it('exports transformed world coordinates after translation, rotation, and scale', () => {
    const block = createBoundaryBlock(
      blockInput({
        id: 'transformed-block',
        points: [
          { x: 10, y: 20, z: 0 },
          { x: 13, y: 20, z: 0 },
        ],
        segments: [{ startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 3 }],
        basePoint: { x: 10, y: 20, z: 0 },
        monuments: [],
        transform: { translation: { x: 5, y: -3, z: 7 }, rotationDeg: 90, scale: 2 },
      }),
    );
    const parsed = parseDxf(writeBoundaryBlocksDxf(block), { fileName: 'transformed.dxf' });

    expect(Array.from(parsed.entities[0]!.pts)).toEqual([15, 17, 7, 15, 23, 7]);
  });

  it('exports block elevation from transform translation while stored geometry remains flat', () => {
    const block = createBoundaryBlock(
      blockInput({
        id: 'elevated-block',
        points: [
          { x: 10, y: 20, z: 0 },
          { x: 15, y: 20, z: 0 },
        ],
        segments: [{ startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 5 }],
        basePoint: { x: 10, y: 20, z: 0 },
        monuments: [{ pointIndex: 1, layer: 'BOUNDARY', typeId: 'corner-pin' }],
        transform: { translation: { x: 0, y: 0, z: 42.125 }, rotationDeg: 0, scale: 1 },
      }),
    );
    const parsed = parseDxf(writeBoundaryBlocksDxf(block), { fileName: 'elevated.dxf' });

    expect(block.points).toEqual([
      { x: 10, y: 20, z: 0 },
      { x: 15, y: 20, z: 0 },
    ]);
    expect(block.basePoint).toEqual({ x: 10, y: 20, z: 0 });
    expect(Array.from(parsed.entities[0]!.pts)).toEqual([10, 20, 42.125, 15, 20, 42.125]);
    expect(parsed.points.map((point) => point.z)).toEqual([42.125]);
  });

  it('writes multiple blocks with layers declared once and all entities present', () => {
    const first = createBoundaryBlock(blockInput({ id: 'first' }));
    const second = createBoundaryBlock(
      blockInput({
        id: 'second',
        points: [
          { x: 200, y: 300, z: 0 },
          { x: 250, y: 300, z: 0 },
        ],
        segments: [{ startIndex: 0, endIndex: 1, layer: 'REFERENCE', courseId: 'r1', recordDirection: 90, recordDistance: 50 }],
        basePoint: { x: 200, y: 300, z: 0 },
        monuments: [{ pointIndex: 1, layer: 'REFERENCE', typeId: 'ref-pin' }],
      }),
    );
    const dxf = writeBoundaryBlocksDxf([first, second]);
    const parsed = parseDxf(dxf, { fileName: 'multi.dxf' });

    expect((dxf.match(/\r\n0\r\nLAYER\r\n/g) ?? []).length).toBe(3);
    expect(parsed.entities).toHaveLength(4);
    expect(parsed.points).toHaveLength(4);
    expect(parsed.entities.filter((entity) => entity.layer === 'REFERENCE')).toHaveLength(2);
  });

  it('writes header extents from transformed LINE endpoints and POINT entities', () => {
    const block = createBoundaryBlock(
      blockInput({
        id: 'extent-block',
        points: [
          { x: 10, y: 20, z: 0 },
          { x: 13, y: 20, z: 0 },
          { x: 9, y: 18, z: 0 },
        ],
        segments: [{ startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 3 }],
        basePoint: { x: 10, y: 20, z: 0 },
        monuments: [{ pointIndex: 2, layer: 'REFERENCE', typeId: 'ref-pin' }],
        transform: { translation: { x: 5, y: -3, z: 7 }, rotationDeg: 90, scale: 2 },
      }),
    );
    const lines = linesOf(writeBoundaryBlocksDxf(block));

    // Hand computation: p0 -> (15,17,7), p1 -> (15,23,7), monument p2 -> (19,15,7).
    const extMin = expectCodeValue(lines, '9', '$EXTMIN');
    expect(lines.slice(extMin, extMin + 8)).toEqual(['9', '$EXTMIN', '10', '15', '20', '15', '30', '7']);
    const extMax = expectCodeValue(lines, '9', '$EXTMAX');
    expect(lines.slice(extMax, extMax + 8)).toEqual(['9', '$EXTMAX', '10', '19', '20', '23', '30', '7']);
  });

  it('omits labels, blocks, inserts, curves, metadata, comments, and non-scope layers', () => {
    const block = createBoundaryBlock(blockInput());
    const dxf = writeBoundaryBlocksDxf(block);
    const parsed = parseDxf(dxf, { fileName: 'exclusions.dxf' });

    expect(dxf).not.toContain('TEXT');
    expect(dxf).not.toContain('MTEXT');
    expect(block.labels).toHaveLength(2);
    expect(dxf).not.toContain(CRLF + 'BLOCK' + CRLF);
    expect(dxf).not.toContain(CRLF + 'INSERT' + CRLF);
    expect(dxf).not.toContain(CRLF + 'BLOCKS' + CRLF);
    expect(dxf).not.toContain(CRLF + 'ARC' + CRLF);
    expect(dxf).not.toContain(CRLF + 'CIRCLE' + CRLF);
    expect(dxf).not.toContain(CRLF + 'ELLIPSE' + CRLF);
    expect(dxf).not.toContain(CRLF + 'SPLINE' + CRLF);
    expect(dxf).not.toContain('block-a');
    expect(dxf).not.toContain('Do not export note');
    expect(dxf).not.toContain('62' + CRLF + '256');
    expect(parsed.layers.map((layer) => layer.name).sort()).toEqual(['BOUNDARY', 'REFERENCE']);
  });

  it('writes empty input, blocks with no monuments, and blocks with no tie', () => {
    const empty = writeBoundaryBlocksDxf([]);
    const emptyParsed = parseDxf(empty, { fileName: 'empty.dxf' });
    const emptyLines = linesOf(empty);
    const emptyExtMin = expectCodeValue(emptyLines, '9', '$EXTMIN');
    const emptyExtMax = expectCodeValue(emptyLines, '9', '$EXTMAX');
    expect(emptyParsed.entities).toHaveLength(0);
    expect(emptyParsed.points).toHaveLength(0);
    expect(emptyLines.slice(emptyExtMin, emptyExtMin + 8)).toEqual(['9', '$EXTMIN', '10', '0', '20', '0', '30', '0']);
    expect(emptyLines.slice(emptyExtMax, emptyExtMax + 8)).toEqual(['9', '$EXTMAX', '10', '0', '20', '0', '30', '0']);
    expect(empty).toContain(CRLF + 'ENTITIES' + CRLF + '0' + CRLF + 'ENDSEC' + CRLF);

    const noMonuments = createBoundaryBlock(blockInput({ id: 'no-monuments', monuments: [] }));
    const noTie = createBoundaryBlock(
      blockInput({
        id: 'no-tie',
        points: [
          { x: 0, y: 0, z: 0 },
          { x: 10, y: 0, z: 0 },
          { x: 10, y: 10, z: 0 },
        ],
        segments: [
          { startIndex: 0, endIndex: 1, layer: 'BOUNDARY', courseId: 'c1', recordDirection: 90, recordDistance: 10 },
          { startIndex: 1, endIndex: 2, layer: 'REFERENCE', courseId: 'c2', recordDirection: 0, recordDistance: 10 },
        ],
        basePoint: { x: 0, y: 0, z: 0 },
        monuments: [{ pointIndex: 2, layer: 'BOUNDARY', typeId: 'corner' }],
      }),
    );
    const parsedNoMonuments = parseDxf(writeBoundaryBlocksDxf(noMonuments), { fileName: 'no-monuments.dxf' });
    const parsedNoTie = parseDxf(writeBoundaryBlocksDxf(noTie), { fileName: 'no-tie.dxf' });

    expect(parsedNoMonuments.entities).toHaveLength(3);
    expect(parsedNoMonuments.points).toHaveLength(0);
    expect(parsedNoTie.entities).toHaveLength(2);
    expect(parsedNoTie.points).toHaveLength(1);
    expect(parsedNoTie.entities.map((entity) => entity.layer)).toEqual(['BOUNDARY', 'REFERENCE']);
  });

  it('formats numbers without exponential notation and preserves significant digits', () => {
    const cases: [number, string][] = [
      [0, '0'],
      [-12.5, '-12.5'],
      [1e-7, '0.0000001'],
      [1.5e-13, '0.00000000000015'],
      [1234567.8901234567, '1234567.8901234567'],
      [3510094.25, '3510094.25'],
      [123456789012345, '123456789012345'],
    ];

    for (const [value, expected] of cases) {
      const formatted = formatDxfNumber(value);
      expect(formatted).toBe(expected);
      expect(formatted).not.toMatch(/[eE]/);
      expect(Number(formatted)).toBe(value);
    }
  });

  it('writes byte-identical output for the same blocks', () => {
    const blocks = [createBoundaryBlock(blockInput({ id: 'deterministic-a' }))];

    expect(writeBoundaryBlocksDxf(blocks)).toBe(writeBoundaryBlocksDxf(blocks));
  });
});

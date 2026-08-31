import {
  applyBoundaryBlockTransform,
  type BoundaryBlock,
  type TransformedBoundaryBlock,
  type TransformedBoundaryBlockPoint,
} from '../boundary/block';
import type { BoundaryCourseLayer } from '../boundary/types';

const CRLF = '\r\n';
const DXF_VERSION = 'AC1009';
const BOUNDARY_LAYER: BoundaryCourseLayer = 'BOUNDARY';
const REFERENCE_LAYER: BoundaryCourseLayer = 'REFERENCE';
const DEFAULT_EXTENTS: DxfExtents = {
  min: { x: 0, y: 0, z: 0 },
  max: { x: 0, y: 0, z: 0 },
};

interface DxfExtents {
  min: TransformedBoundaryBlockPoint;
  max: TransformedBoundaryBlockPoint;
}

// DXF R12 is the most universally readable DXF and Civil 3D and Carlson import it
// without negotiation. R12 does not support LWPOLYLINE, which is fine here:
// one LINE per segment maps exactly onto the index-based segment model with no
// contiguity detection, and the tie does not need to be contiguous with the traverse.
// R12 also does not require entity handles, keeping output deterministic with no id
// generation in the writer.
//
// Entity group codes are intentionally emitted unpadded. If manual Civil 3D or
// Carlson validation later fails, the first compatibility trial should be
// right-justifying group codes in a three-character field for older readers.
//
// Layer colors use conservative ACI values: 7 (white/black by background) for
// boundary geometry and 3 (green) for reference geometry. Entity colors are omitted
// so the drawing remains BYLAYER.

export function formatDxfNumber(value: number): string {
  if (!Number.isFinite(value)) throw new Error('DXF coordinates must be finite numbers');
  if (Object.is(value, -0) || value === 0) return '0';
  return trimPlainDecimal(expandExponential(String(value)));
}

export function writeBoundaryBlocksDxf(blocks: BoundaryBlock | readonly BoundaryBlock[]): string {
  const list = Array.isArray(blocks) ? blocks : [blocks];
  const transformedBlocks = list.map(applyBoundaryBlockTransform);
  const lines: string[] = [];

  writeHeader(lines, computeExtents(transformedBlocks));
  writeTables(lines);
  lines.push('0', 'SECTION', '2', 'ENTITIES');
  for (const block of transformedBlocks) writeBlockEntities(lines, block);
  lines.push('0', 'ENDSEC', '0', 'EOF');

  return `${lines.join(CRLF)}${CRLF}`;
}

function writeHeader(lines: string[], extents: DxfExtents): void {
  lines.push(
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    DXF_VERSION,
    '9',
    '$EXTMIN',
    '10',
    formatDxfNumber(extents.min.x),
    '20',
    formatDxfNumber(extents.min.y),
    '30',
    formatDxfNumber(extents.min.z),
    '9',
    '$EXTMAX',
    '10',
    formatDxfNumber(extents.max.x),
    '20',
    formatDxfNumber(extents.max.y),
    '30',
    formatDxfNumber(extents.max.z),
    '0',
    'ENDSEC',
  );
}

function writeTables(lines: string[]): void {
  lines.push(
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LTYPE',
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
  );
  writeLayer(lines, '0', 7);
  writeLayer(lines, BOUNDARY_LAYER, 7);
  writeLayer(lines, REFERENCE_LAYER, 3);
  lines.push('0', 'ENDTAB', '0', 'ENDSEC');
}

function writeLayer(lines: string[], name: string, color: number): void {
  lines.push('0', 'LAYER', '2', name, '70', '0', '62', String(color), '6', 'CONTINUOUS');
}

function writeBlockEntities(lines: string[], block: TransformedBoundaryBlock): void {
  for (const segment of block.segments) {
    writeLineEntity(lines, segment.layer, block.points[segment.startIndex]!, block.points[segment.endIndex]!);
  }
  for (const monument of block.monuments) {
    writePointEntity(lines, monument.layer, block.points[monument.pointIndex]!);
  }
}

function computeExtents(blocks: readonly TransformedBoundaryBlock[]): DxfExtents {
  let extents: DxfExtents | null = null;
  const includePoint = (point: TransformedBoundaryBlockPoint): void => {
    if (!extents) {
      extents = {
        min: { ...point },
        max: { ...point },
      };
      return;
    }
    extents.min.x = Math.min(extents.min.x, point.x);
    extents.min.y = Math.min(extents.min.y, point.y);
    extents.min.z = Math.min(extents.min.z, point.z);
    extents.max.x = Math.max(extents.max.x, point.x);
    extents.max.y = Math.max(extents.max.y, point.y);
    extents.max.z = Math.max(extents.max.z, point.z);
  };

  for (const block of blocks) {
    for (const segment of block.segments) {
      includePoint(block.points[segment.startIndex]!);
      includePoint(block.points[segment.endIndex]!);
    }
    for (const monument of block.monuments) includePoint(block.points[monument.pointIndex]!);
  }

  return extents ?? DEFAULT_EXTENTS;
}

function writeLineEntity(
  lines: string[],
  layer: BoundaryCourseLayer,
  start: TransformedBoundaryBlockPoint,
  end: TransformedBoundaryBlockPoint,
): void {
  lines.push(
    '0',
    'LINE',
    '8',
    layer,
    '10',
    formatDxfNumber(start.x),
    '20',
    formatDxfNumber(start.y),
    '30',
    formatDxfNumber(start.z),
    '11',
    formatDxfNumber(end.x),
    '21',
    formatDxfNumber(end.y),
    '31',
    formatDxfNumber(end.z),
  );
}

function writePointEntity(lines: string[], layer: BoundaryCourseLayer, point: TransformedBoundaryBlockPoint): void {
  lines.push(
    '0',
    'POINT',
    '8',
    layer,
    '10',
    formatDxfNumber(point.x),
    '20',
    formatDxfNumber(point.y),
    '30',
    formatDxfNumber(point.z),
  );
}

function expandExponential(value: string): string {
  const match = /^(-?)(\d)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(value);
  if (!match) return value;

  const sign = match[1]!;
  const integer = match[2]!;
  const fraction = match[3] ?? '';
  const exponent = Number(match[4]!);
  const digits = `${integer}${fraction}`;
  const decimalIndex = 1 + exponent;

  if (decimalIndex <= 0) return `${sign}0.${'0'.repeat(-decimalIndex)}${digits}`;
  if (decimalIndex >= digits.length) return `${sign}${digits}${'0'.repeat(decimalIndex - digits.length)}`;
  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
}

function trimPlainDecimal(value: string): string {
  if (!value.includes('.')) return value;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return trimmed === '-0' ? '0' : trimmed;
}

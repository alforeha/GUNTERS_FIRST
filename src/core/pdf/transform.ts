import type { PdfCalibration, PdfPlacement } from '../contract';

export const DEFAULT_PIXELS_PER_UNIT = 100;

export interface PdfTransformPoint2 {
  x: number;
  y: number;
}

export interface PdfTransformPoint3 {
  x: number;
  y: number;
  z: number;
}

export interface PdfTransformOrigin {
  0: number;
  1: number;
  2: number;
}

export interface PdfSheetTransformInput {
  calibration: PdfCalibration | null;
  orientation: number | null;
  relativeLayoutPx: PdfTransformPoint2;
  widthPx150: number;
  heightPx150: number;
  placement: PdfPlacement | null;
}

export function pixelsPerUnitForSheet(sheet: Pick<PdfSheetTransformInput, 'calibration'>): number {
  // The app is unitless Cartesian. calibration.unit is deliberately ignored here;
  // page calibration semantics are slated for separate Owner review.
  const calibration: PdfCalibration | null = sheet.calibration;
  return calibration && Number.isFinite(calibration.pixelsPerUnit) && calibration.pixelsPerUnit > 0
    ? calibration.pixelsPerUnit
    : DEFAULT_PIXELS_PER_UNIT;
}

export function sheetWorldSize(sheet: Pick<PdfSheetTransformInput, 'calibration' | 'widthPx150' | 'heightPx150'>): { width: number; height: number } {
  const ppu = pixelsPerUnitForSheet(sheet);
  return {
    width: sheet.widthPx150 / ppu,
    height: sheet.heightPx150 / ppu,
  };
}

export function sheetToWorld(
  sheet: PdfSheetTransformInput,
  point: PdfTransformPoint2,
  origin: PdfTransformOrigin = [0, 0, 0],
): PdfTransformPoint3 {
  const ppu = pixelsPerUnitForSheet(sheet);
  const localX = point.x / ppu - sheet.widthPx150 / ppu / 2;
  const localY = sheet.heightPx150 / ppu / 2 - point.y / ppu;
  const placement = sheet.placement;
  if (placement) {
    const rad = (placement.anchorRotationDeg * Math.PI) / 180;
    const cz = Math.cos(rad);
    const sz = Math.sin(rad);
    const rx = sheet.relativeLayoutPx.x / ppu;
    const ry = sheet.relativeLayoutPx.y / ppu;
    const at = placement.anchorTranslation;
    const groupX = at.x + rx * cz - ry * sz - origin[0];
    const groupY = at.y + rx * sz + ry * cz - origin[1];
    const groupZ = at.z - origin[2];
    const sheetRotRad = ((sheet.orientation ?? 0) * Math.PI) / 180;
    const rotation = rad + sheetRotRad;
    return {
      x: groupX + localX * Math.cos(rotation) - localY * Math.sin(rotation),
      y: groupY + localX * Math.sin(rotation) + localY * Math.cos(rotation),
      z: groupZ,
    };
  }
  const rotation = ((sheet.orientation ?? 0) * Math.PI) / 180;
  const groupX = sheet.relativeLayoutPx.x / ppu;
  const groupY = sheet.relativeLayoutPx.y / ppu;
  return {
    x: groupX + localX * Math.cos(rotation) - localY * Math.sin(rotation),
    y: groupY + localX * Math.sin(rotation) + localY * Math.cos(rotation),
    z: 0,
  };
}

export function worldToSheet(
  sheet: PdfSheetTransformInput,
  point: PdfTransformPoint3,
  origin: PdfTransformOrigin = [0, 0, 0],
): PdfTransformPoint2 {
  const ppu = pixelsPerUnitForSheet(sheet);
  const placement = sheet.placement;
  let groupX: number;
  let groupY: number;
  let rotation: number;
  if (placement) {
    const rad = (placement.anchorRotationDeg * Math.PI) / 180;
    const cz = Math.cos(rad);
    const sz = Math.sin(rad);
    const rx = sheet.relativeLayoutPx.x / ppu;
    const ry = sheet.relativeLayoutPx.y / ppu;
    const at = placement.anchorTranslation;
    groupX = at.x + rx * cz - ry * sz - origin[0];
    groupY = at.y + rx * sz + ry * cz - origin[1];
    const sheetRotRad = ((sheet.orientation ?? 0) * Math.PI) / 180;
    rotation = rad + sheetRotRad;
  } else {
    groupX = sheet.relativeLayoutPx.x / ppu;
    groupY = sheet.relativeLayoutPx.y / ppu;
    rotation = ((sheet.orientation ?? 0) * Math.PI) / 180;
  }
  const dx = point.x - groupX;
  const dy = point.y - groupY;
  const localX = dx * Math.cos(-rotation) - dy * Math.sin(-rotation);
  const localY = dx * Math.sin(-rotation) + dy * Math.cos(-rotation);
  return {
    x: localX * ppu + sheet.widthPx150 / 2,
    y: -localY * ppu + sheet.heightPx150 / 2,
  };
}

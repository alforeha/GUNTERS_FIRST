import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PIXELS_PER_UNIT,
  pixelsPerUnitForSheet,
  sheetToWorld,
  worldToSheet,
  type PdfSheetTransformInput,
  type PdfTransformPoint2,
  type PdfTransformPoint3,
} from '../src/core/pdf/transform';

function baseSheet(overrides: Partial<PdfSheetTransformInput> = {}): PdfSheetTransformInput {
  return {
    calibration: null,
    orientation: null,
    relativeLayoutPx: { x: 0, y: 0 },
    widthPx150: 200,
    heightPx150: 100,
    placement: null,
    ...overrides,
  };
}

function sceneScaleForSheet(sheet: PdfSheetTransformInput): number {
  return DEFAULT_PIXELS_PER_UNIT / pixelsPerUnitForSheet(sheet);
}

function pdfSceneSheetPointToScene(sheet: PdfSheetTransformInput, sp: PdfTransformPoint2): PdfTransformPoint2 {
  const sf = sceneScaleForSheet(sheet);
  const a = -(sheet.orientation ?? 0) * Math.PI / 180;
  const A = sp.x - sheet.widthPx150 / 2;
  const B = sp.y - sheet.heightPx150 / 2;
  return {
    x: (A * Math.cos(a) - B * Math.sin(a) + sheet.relativeLayoutPx.x) * sf,
    y: (-A * Math.sin(a) - B * Math.cos(a) + sheet.relativeLayoutPx.y) * sf,
  };
}

function pdfSceneSceneToSheetPoint(sheet: PdfSheetTransformInput, scenePoint: PdfTransformPoint2): PdfTransformPoint2 {
  const sf = sceneScaleForSheet(sheet);
  const a = -(sheet.orientation ?? 0) * Math.PI / 180;
  const sx = scenePoint.x / sf;
  const sy = scenePoint.y / sf;
  const dx = sx - sheet.relativeLayoutPx.x;
  const dy = sy - sheet.relativeLayoutPx.y;
  return {
    x: dx * Math.cos(a) - dy * Math.sin(a) + sheet.widthPx150 / 2,
    y: -dx * Math.sin(a) - dy * Math.cos(a) + sheet.heightPx150 / 2,
  };
}

function expectPointClose(actual: PdfTransformPoint2, expected: PdfTransformPoint2, tolerance = 1e-9): void {
  expect(Math.abs(actual.x - expected.x)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.y - expected.y)).toBeLessThanOrEqual(tolerance);
}

function absoluteRoundTripError(sheet: PdfSheetTransformInput, point: PdfTransformPoint2, origin: readonly [number, number, number] = [0, 0, 0]): number {
  const world = sheetToWorld(sheet, point, origin);
  const roundTrip = worldToSheet(sheet, world, origin);
  return Math.max(Math.abs(roundTrip.x - point.x), Math.abs(roundTrip.y - point.y));
}

describe('PDF sheet/world transform', () => {
  it('keeps existing forward goldens unchanged for uncalibrated and foot-calibrated sheets', () => {
    expect(sheetToWorld(baseSheet(), { x: 37, y: 82 })).toEqual({ x: -0.63, y: -0.31999999999999995, z: 0 });
    expect(sheetToWorld(baseSheet({ relativeLayoutPx: { x: 300, y: -200 } }), { x: 37, y: 82 })).toEqual({ x: 2.37, y: -2.32, z: 0 });
    expect(sheetToWorld(baseSheet({
      calibration: { method: 'scale-bar', pixelsPerUnit: 25, unit: 'foot', label: 'golden' },
      relativeLayoutPx: { x: 300, y: -200 },
    }), { x: 37, y: 82 })).toEqual({ x: 9.48, y: -9.28, z: 0 });
    expect(sheetToWorld(baseSheet({
      orientation: 30,
      relativeLayoutPx: { x: 300, y: -200 },
    }), { x: 37, y: 82 })).toEqual({ x: 2.614403995615804, y: -2.5921281292110203, z: 0 });
    expect(sheetToWorld(baseSheet({
      orientation: 10,
      relativeLayoutPx: { x: 200, y: -75 },
      placement: {
        pairs: [],
        anchorTranslation: { x: 1000, y: 2000, z: 30 },
        anchorRotationDeg: 15,
        scale: 7,
        residualFt: null,
      },
    }), { x: 37, y: 82 }, [900, 1900, 20])).toEqual({ x: 101.69022987432906, y: 99.2369257237399, z: 10 });
    expect(sheetToWorld(baseSheet({
      widthPx150: 150,
      heightPx150: 150,
      relativeLayoutPx: { x: 0, y: -1650 },
    }), { x: 37, y: 82 })).toEqual({ x: -0.38, y: -16.57, z: 0 });
  });

  it('uses one unitless pixels-per-unit convention for meter-labelled sheets', () => {
    const sheet = baseSheet({
      calibration: { method: 'known-distance', pixelsPerUnit: 10, unit: 'meter', label: 'meter' },
      relativeLayoutPx: { x: 300, y: -200 },
    });

    expect(pixelsPerUnitForSheet(sheet)).toBe(10);
    expect(sheetToWorld(sheet, { x: 37, y: 82 })).toEqual({ x: 23.7, y: -23.2, z: 0 });
  });

  it('pins independent inverse goldens from hand arithmetic', () => {
    // Untranslated: dx = 0.25, dy = -0.1, ppu = 100.
    // x = 0.25 * 100 + 100 = 125; y = -(-0.1) * 100 + 50 = 60.
    expect(worldToSheet(baseSheet(), { x: 0.25, y: -0.1, z: 0 })).toEqual({ x: 125, y: 60 });

    // Translated: group = (300 / 100, -200 / 100) = (3, -2).
    // dx = 3.25 - 3 = 0.25; dy = -2.1 - -2 = -0.1.
    // x = 0.25 * 100 + 100 = 125; y = -(-0.10000000000000009) * 100 + 50 = 60.00000000000001.
    expect(worldToSheet(baseSheet({ relativeLayoutPx: { x: 300, y: -200 } }), { x: 3.25, y: -2.1, z: 0 })).toEqual({ x: 125, y: 60.00000000000001 });

    // Non-default calibration: ppu = 25, group = (300 / 25, -200 / 25) = (12, -8).
    // dx = 13 - 12 = 1; dy = -9.2 - -8 = -1.1999999999999993.
    // x = 1 * 25 + 100 = 125; y = -dy * 25 + 50 = 79.99999999999999.
    expect(worldToSheet(baseSheet({
      calibration: { method: 'scale-value', pixelsPerUnit: 25, unit: 'foot', label: 'golden' },
      relativeLayoutPx: { x: 300, y: -200 },
    }), { x: 13, y: -9.2, z: 0 })).toEqual({ x: 125, y: 79.99999999999999 });

    // Orientation 30 deg: local for sheet (125,82) is (0.25,-0.32).
    // world = (3,-2) + rotate30(0.25,-0.32) = (3.37650635094611,-2.1521281292110204).
    expectPointClose(worldToSheet(baseSheet({
      orientation: 30,
      relativeLayoutPx: { x: 300, y: -200 },
    }), { x: 3.37650635094611, y: -2.1521281292110204, z: 0 }), { x: 125, y: 82 });

    // Placement: anchor rotation 15 deg rotates relative layout to group
    // (102.12596593640512,99.79319372048826), then orientation adds to 25 deg.
    // local for sheet (125,82) is (0.25,-0.32).
    // world = group + rotate25(0.25,-0.32) = (102.48778072692132,99.60882979407171).
    expectPointClose(worldToSheet(baseSheet({
      orientation: 10,
      relativeLayoutPx: { x: 200, y: -75 },
      placement: {
        pairs: [],
        anchorTranslation: { x: 1000, y: 2000, z: 30 },
        anchorRotationDeg: 15,
        scale: 7,
        residualFt: null,
      },
    }), { x: 102.48778072692132, y: 99.60882979407171, z: 10 }, [900, 1900, 20]), { x: 125, y: 82 });

    // Group-relative: ppu = 100, group = (0, -1650 / 100) = (0, -16.5).
    // dx = -0.38; dy = -16.57 - -16.5 = -0.07000000000000028.
    // x = -0.38 * 100 + 75 = 37; y = -dy * 100 + 75 = 82.00000000000003.
    expectPointClose(worldToSheet(baseSheet({
      widthPx150: 150,
      heightPx150: 150,
      relativeLayoutPx: { x: 0, y: -1650 },
    }), { x: -0.38, y: -16.57, z: 0 }), { x: 37, y: 82.00000000000003 });
  });

  it('distinguishes translation applied before rotation from after rotation', () => {
    const sheet = baseSheet({
      orientation: 90,
      relativeLayoutPx: { x: 300, y: -200 },
    });

    expect(sheetToWorld(sheet, { x: 200, y: 50 })).toEqual({ x: 3, y: -1, z: 0 });
  });

  it('keeps sheet pixels outside bounds linear and invertible', () => {
    const sheet = baseSheet({
      orientation: 33.333,
      relativeLayoutPx: { x: 120, y: -240 },
      calibration: { method: 'known-distance', pixelsPerUnit: 37.5, unit: 'meter', label: 'meter' },
    });
    const outsidePoints = [
      { x: -25, y: -40 },
      { x: 250, y: 150 },
      { x: 1000, y: -500 },
    ];

    for (const point of outsidePoints) {
      expectPointClose(worldToSheet(sheet, sheetToWorld(sheet, point)), point);
    }
  });

  it('pins unplaced sheets as ignoring SceneOrigin', () => {
    const sheet = baseSheet({
      orientation: 33,
      relativeLayoutPx: { x: 300, y: -200 },
    });

    expect(sheetToWorld(sheet, { x: 37, y: 82 }, [0, 0, 0])).toEqual(sheetToWorld(sheet, { x: 37, y: 82 }, [1000, 2000, 30]));
  });

  it('pins placed SceneOrigin rebase invariance in real-world coordinates', () => {
    const sheet = baseSheet({
      orientation: 10,
      relativeLayoutPx: { x: 200, y: -75 },
      placement: {
        pairs: [],
        anchorTranslation: { x: 1000, y: 2000, z: 30 },
        anchorRotationDeg: 15,
        scale: 7,
        residualFt: null,
      },
    });
    const originA = [900, 1900, 20] as const;
    const originB = [123, 456, 7] as const;
    const pointA = sheetToWorld(sheet, { x: 100, y: 50 }, originA);
    const pointB = sheetToWorld(sheet, { x: 100, y: 50 }, originB);

    expect(pointA).toEqual({ x: 102.12596593640512, y: 99.79319372048826, z: 10 });
    expect(pointB).toEqual({ x: 879.1259659364051, y: 1543.7931937204883, z: 23 });
    expect({ x: pointA.x + originA[0], y: pointA.y + originA[1], z: pointA.z + originA[2] }).toEqual({
      x: 1002.1259659364051,
      y: 1999.7931937204883,
      z: 30,
    });
    expect({ x: pointB.x + originB[0], y: pointB.y + originB[1], z: pointB.z + originB[2] }).toEqual({
      x: 1002.1259659364051,
      y: 1999.7931937204883,
      z: 30,
    });
  });

  it('pins agreement with PdfScene 2D sheet pixel space', () => {
    const sheet = baseSheet({
      calibration: { method: 'known-distance', pixelsPerUnit: 25, unit: 'meter', label: 'meter' },
      orientation: 30,
      relativeLayoutPx: { x: 300, y: -200 },
    });
    const sheetPoint = { x: 37, y: 82 };
    const scenePoint = pdfSceneSheetPointToScene(sheet, sheetPoint);
    const worldPoint = sheetToWorld(sheet, sheetPoint);

    expectPointClose({
      x: scenePoint.x / DEFAULT_PIXELS_PER_UNIT,
      y: scenePoint.y / DEFAULT_PIXELS_PER_UNIT,
    }, { x: worldPoint.x, y: worldPoint.y });
    expectPointClose(pdfSceneSceneToSheetPoint(sheet, scenePoint), sheetPoint);
  });

  it('keeps round-trip error within tolerance for representative cases', () => {
    const sheets: Array<[PdfSheetTransformInput, readonly [number, number, number]]> = [
      [baseSheet(), [0, 0, 0]],
      [baseSheet({ orientation: 90, relativeLayoutPx: { x: 300, y: -200 } }), [0, 0, 0]],
      [baseSheet({ orientation: 180, relativeLayoutPx: { x: 300, y: -200 } }), [0, 0, 0]],
      [baseSheet({ orientation: 270, relativeLayoutPx: { x: 300, y: -200 } }), [0, 0, 0]],
      [baseSheet({
        orientation: 33.333,
        relativeLayoutPx: { x: 120, y: -240 },
        calibration: { method: 'known-distance', pixelsPerUnit: 37.5, unit: 'meter', label: 'meter' },
      }), [0, 0, 0]],
      [baseSheet({
        orientation: 10,
        relativeLayoutPx: { x: 200, y: -75 },
        placement: {
          pairs: [],
          anchorTranslation: { x: 1000, y: 2000, z: 30 },
          anchorRotationDeg: 15,
          scale: 7,
          residualFt: null,
        },
      }), [900, 1900, 20]],
    ];
    const points = [
      { x: 0, y: 0 },
      { x: 37, y: 82 },
      { x: -25, y: -40 },
      { x: 250, y: 150 },
    ];

    let maxError = 0;
    for (const [sheet, origin] of sheets) {
      for (const point of points) {
        maxError = Math.max(maxError, absoluteRoundTripError(sheet, point, origin));
      }
    }

    expect(maxError).toBeLessThanOrEqual(1e-9);
    expect(absoluteRoundTripError(baseSheet({ relativeLayoutPx: { x: 300, y: -200 } }), { x: 0, y: 0 })).toBe(0);
  });
});

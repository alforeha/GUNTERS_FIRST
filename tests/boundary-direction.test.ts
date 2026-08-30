import { describe, expect, it } from 'vitest';

import {
  bearingFromCanonical,
  canonicalFromBearing,
  canonicalFromNorthAzimuth,
  canonicalFromQuadrantBearing,
  dmsToDecimalDegrees,
  formatBearing,
  formatNorthAzimuth,
  northAzimuthFromCanonical,
  parseBearingDisplay,
  parseNorthAzimuthDisplay,
  validateQuadrantBearingInput,
} from '../src/core/boundary/direction';

describe('direction conversion', () => {
  it('converts all four quadrant bearings to hand-computed canonical azimuths', () => {
    expect(canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45, minutes: 0, seconds: 0 })).toBe(45.0);
    expect(canonicalFromQuadrantBearing({ quadrant: 'SE', degrees: 45, minutes: 0, seconds: 0 })).toBe(135.0);
    expect(canonicalFromQuadrantBearing({ quadrant: 'SW', degrees: 45, minutes: 0, seconds: 0 })).toBe(225.0);
    expect(canonicalFromQuadrantBearing({ quadrant: 'NW', degrees: 45, minutes: 0, seconds: 0 })).toBe(315.0);
  });

  it('converts DMS bearing input to decimal degrees before quadrant conversion', () => {
    expect(canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 30, minutes: 15, seconds: 45 })).toBe(30.2625);
    expect(canonicalFromQuadrantBearing({ quadrant: 'NW', degrees: 89, minutes: 59, seconds: 59 })).toBeCloseTo(
      Number('270.00027777777776'),
      12,
    );
    expect(canonicalFromQuadrantBearing({ quadrant: 'SE', degrees: 0, minutes: 0, seconds: 1 })).toBe(
      179.99972222222223,
    );
    expect(canonicalFromQuadrantBearing({ quadrant: 'SW', degrees: 12, minutes: 34, seconds: 56 })).toBe(
      192.5822222222222,
    ); // 180 + (12 + 34 / 60 + 56 / 3600)
  });

  it('converts separate DMS fields to decimal degrees', () => {
    expect(dmsToDecimalDegrees({ degrees: 45, minutes: 30, seconds: 0 })).toBe(45.5);
    expect(dmsToDecimalDegrees({ degrees: 0, minutes: 0, seconds: 1 })).toBe(0.0002777777777777778);
    expect(dmsToDecimalDegrees({ degrees: 89, minutes: 59, seconds: 59 })).toBe(89.99972222222222);
  });

  it('accepts decimal input only in the last supplied bearing unit', () => {
    expect(parseBearingDisplay('N 45-30-22.75 E')).toBe(45.50631944444444); // 45 + 30 / 60 + 22.75 / 3600
    expect(canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45, minutes: 30, seconds: 22.75 })).toBe(
      45.50631944444444,
    ); // 45 + 30 / 60 + 22.75 / 3600
    expect(parseBearingDisplay('N 45-30.5 E')).toBe(45.50833333333333); // 45 + 30.5 / 60
    expect(canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45, minutes: 30.5 })).toBe(45.50833333333333); // 45 + 30.5 / 60
    expect(parseBearingDisplay('N 45.5083 E')).toBe(45.5083); // 45.5083 exactly
    expect(canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45.5083 })).toBe(45.5083); // 45.5083 exactly
    expect(parseNorthAzimuthDisplay('45.5083')).toBe(45.5083);
    expect(parseBearingDisplay('N 45-30-22.7500 E')).toBe(45.50631944444444); // 45 + 30 / 60 + 22.7500 / 3600
    expect(parseBearingDisplay('S 12-34-56.78 W')).toBeCloseTo(Number('192.58243888888887'), 12); // 180 + 12 + 34 / 60 + 56.78 / 3600
  });

  it('rejects mixed decimal precision bearing forms', () => {
    expect(() => parseBearingDisplay('N 45-30.5-15 E')).toThrow(/minutes/);
    expect(() => canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45, minutes: 30.5, seconds: 15 })).toThrow(
      /minutes/,
    );
    expect(() => parseBearingDisplay('N 45.5-30-00 E')).toThrow(/degrees/);
    expect(() => canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45.5, minutes: 30, seconds: 0 })).toThrow(
      /degrees/,
    );
    expect(() => canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 45.5, minutes: 30 })).toThrow(/degrees/);
  });

  it('keeps equivalent bearing and north azimuth inputs on identical canonical values', () => {
    const bearing = canonicalFromQuadrantBearing({ quadrant: 'SE', degrees: 44, minutes: 30, seconds: 0 });
    const azimuth = canonicalFromNorthAzimuth(135.5); // 180 - (44 + 30 / 60)

    expect(bearing).toBe(135.5);
    expect(azimuth).toBe(135.5);
    expect(bearing).toBe(azimuth);
  });

  it('accepts deed-style due east and west quadrant bearing input', () => {
    expect(parseBearingDisplay('N 90-00-00 E')).toBe(90.0);
    expect(parseBearingDisplay('S 90-00-00 E')).toBe(90.0);
    expect(parseBearingDisplay('N 90-00-00 W')).toBe(270.0);
    expect(parseBearingDisplay('S 90-00-00 W')).toBe(270.0);
    expect(parseBearingDisplay('N 00-00-00 E')).toBe(0.0);
    expect(parseBearingDisplay('N 00-00-00 W')).toBe(0.0);
    expect(parseBearingDisplay('S 00-00-00 E')).toBe(180.0);
    expect(parseBearingDisplay('S 00-00-00 W')).toBe(180.0);
  });

  it('normalizes exactly 360 to 0 while retaining near-zero and near-360 values', () => {
    expect(canonicalFromNorthAzimuth(0)).toBe(0);
    expect(canonicalFromNorthAzimuth(360)).toBe(0);
    expect(canonicalFromNorthAzimuth(0.0000000000001)).toBe(0.0000000000001);
    expect(canonicalFromNorthAzimuth(359.99999999999994)).toBe(359.99999999999994);
    expect(canonicalFromQuadrantBearing({ quadrant: 'NW', degrees: 0, minutes: 0, seconds: 1 })).toBe(
      359.9997222222222,
    ); // 360 - (1 / 3600)
    expect(canonicalFromQuadrantBearing({ quadrant: 'NW', degrees: 0, minutes: 0, seconds: 0.000000001 })).toBe(
      359.9999999999997,
    ); // 360 - (0.000000001 / 3600)
    expect(canonicalFromQuadrantBearing({ quadrant: 'NW', degrees: 0, minutes: 0, seconds: 0 })).toBe(0.0);
  });

  it('converts canonical azimuths back to hand-computed bearing values', () => {
    expect(bearingFromCanonical(30)).toEqual({ kind: 'quadrant', quadrant: 'NE', decimalDegrees: 30 });
    expect(bearingFromCanonical(150)).toEqual({ kind: 'quadrant', quadrant: 'SE', decimalDegrees: 30 });
    expect(bearingFromCanonical(210)).toEqual({ kind: 'quadrant', quadrant: 'SW', decimalDegrees: 30 });
    expect(bearingFromCanonical(330)).toEqual({ kind: 'quadrant', quadrant: 'NW', decimalDegrees: 30 });
    const nearWest = bearingFromCanonical(Number('270.00027777777776'));

    expect(nearWest.kind).toBe('quadrant');
    if (nearWest.kind !== 'quadrant') throw new Error('expected quadrant bearing');
    expect(nearWest.quadrant).toBe('NW');
    expect(nearWest.decimalDegrees).toBeCloseTo(Number('89.99972222222224'), 12); // 360 - 270.00027777777776
  });

  it('uses a deterministic cardinal direction rule in bearing form', () => {
    expect(bearingFromCanonical(0)).toEqual({ kind: 'cardinal', cardinal: 'N' });
    expect(bearingFromCanonical(90)).toEqual({ kind: 'cardinal', cardinal: 'E' });
    expect(bearingFromCanonical(180)).toEqual({ kind: 'cardinal', cardinal: 'S' });
    expect(bearingFromCanonical(270)).toEqual({ kind: 'cardinal', cardinal: 'W' });
    expect(formatBearing(0)).toBe('N');
    expect(formatBearing(90)).toBe('E');
    expect(formatBearing(180)).toBe('S');
    expect(formatBearing(270)).toBe('W');
  });

  it('formats bearing display seconds with two decimals by default', () => {
    expect(formatBearing(45.50631944444444)).toBe('N 45-30-22.75 E');
    expect(formatBearing(45)).toBe('N 45-00-00.00 E');
    expect(formatBearing(45.50631944444444, 3)).toBe('N 45-30-22.750 E');
    expect(formatBearing(0)).toBe('N');
    expect(formatBearing(90)).toBe('E');
    expect(formatBearing(180)).toBe('S');
    expect(formatBearing(270)).toBe('W');
  });

  it('rejects invalid minutes and seconds instead of normalizing them', () => {
    expect(() => dmsToDecimalDegrees({ degrees: 10, minutes: 75, seconds: 0 })).toThrow(/minutes/);
    expect(() => dmsToDecimalDegrees({ degrees: 10, minutes: 59.5, seconds: 0 })).toThrow(/minutes/);
    expect(() => dmsToDecimalDegrees({ degrees: 10, minutes: 0, seconds: 60 })).toThrow(/seconds/);
    expect(() => dmsToDecimalDegrees({ degrees: 10, minutes: 0, seconds: -1 })).toThrow(/seconds/);
  });

  it('rejects out-of-domain azimuth and quadrant bearing input', () => {
    expect(() => canonicalFromNorthAzimuth(-0.0001)).toThrow(/north azimuth/);
    expect(() => canonicalFromNorthAzimuth(360.0001)).toThrow(/north azimuth/);
    expect(() => validateQuadrantBearingInput({ quadrant: 'NE', degrees: 90, minutes: 0, seconds: 0 })).not.toThrow();
    expect(canonicalFromQuadrantBearing({ quadrant: 'NE', degrees: 90, minutes: 0, seconds: 0 })).toBe(90.0);
    expect(() => validateQuadrantBearingInput({ quadrant: 'NE', degrees: 90, minutes: 0, seconds: 0.0036 })).toThrow(
      /bearing angle/,
    ); // 90 + 0.0036 / 3600 = 90.000001
    expect(() => validateQuadrantBearingInput({ quadrant: 'NE', degrees: 91, minutes: 0, seconds: 0 })).toThrow(
      /bearing angle/,
    );
    expect(() =>
      validateQuadrantBearingInput({ quadrant: 'NE', degrees: 89, minutes: 59, seconds: 59.999 }),
    ).not.toThrow();
  });

  it('rejects invalid azimuth display strings before numeric coercion', () => {
    expect(() => parseNorthAzimuthDisplay('')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('   ')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('abc')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('4 5')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('--45')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('0x5A')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('1e2')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('Infinity')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('-Infinity')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('NaN')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay(',')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('.')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('+')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('45deg')).toThrow(/plain decimal/);
  });

  it('documents plain decimal azimuth display string decisions', () => {
    expect(() => parseNorthAzimuthDisplay('+45')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('45.')).toThrow(/plain decimal/);
    expect(() => parseNorthAzimuthDisplay('.5')).toThrow(/plain decimal/);
    expect(parseNorthAzimuthDisplay('045')).toBe(45.0);
    expect(parseNorthAzimuthDisplay('45.0000')).toBe(45.0);
    expect(() => parseNorthAzimuthDisplay('-45')).toThrow(/north azimuth/);
  });

  it('retains decimal precision to full Float64 for canonical north azimuths', () => {
    const precise = 123.45678901234567;

    expect(canonicalFromNorthAzimuth(precise)).toBe(precise);
    expect(northAzimuthFromCanonical(precise)).toBe(precise);
    expect(formatNorthAzimuth(precise)).toBe('123.45678901234567');
  });

  it('keeps canonical precision decoupled from lossy formatted bearing display', () => {
    const canonical = 45.506320555555554; // 45 + 30 / 60 + 22.754 / 3600

    expect(canonicalFromNorthAzimuth(canonical)).toBe(45.506320555555554);
    expect(formatBearing(canonical)).toBe('N 45-30-22.75 E');
    expect(parseBearingDisplay(formatBearing(canonical))).toBe(45.50631944444444); // 45 + 30 / 60 + 22.75 / 3600
    expect(parseBearingDisplay(formatBearing(canonical))).not.toBe(canonical);
  });

  it('round trips formatted bearing displays through explicit expected canonical values', () => {
    expect(formatBearing(45)).toBe('N 45-00-00.00 E');
    expect(parseBearingDisplay('N 45-00-00 E')).toBe(45.0);
    expect(parseBearingDisplay(formatBearing(45))).toBe(45.0);

    expect(formatBearing(135)).toBe('S 45-00-00.00 E');
    expect(parseBearingDisplay('S 45-00-00 E')).toBe(135.0);
    expect(parseBearingDisplay(formatBearing(135))).toBe(135.0);

    expect(formatBearing(225)).toBe('S 45-00-00.00 W');
    expect(parseBearingDisplay('S 45-00-00 W')).toBe(225.0);
    expect(parseBearingDisplay(formatBearing(225))).toBe(225.0);

    expect(formatBearing(315)).toBe('N 45-00-00.00 W');
    expect(parseBearingDisplay('N 45-00-00 W')).toBe(315.0);
    expect(parseBearingDisplay(formatBearing(315))).toBe(315.0);
  });

  it('round trips formatted cardinal and azimuth displays through explicit expected canonical values', () => {
    expect(parseBearingDisplay(formatBearing(90))).toBe(90.0);
    expect(parseBearingDisplay(formatBearing(270))).toBe(270.0);
    expect(formatNorthAzimuth(360)).toBe('0.0');
    expect(parseNorthAzimuthDisplay(formatNorthAzimuth(360))).toBe(0.0);
  });

  it('converts Bearing union input to canonical values', () => {
    expect(canonicalFromBearing({ kind: 'cardinal', cardinal: 'E' })).toBe(90.0);
    expect(canonicalFromBearing({ kind: 'quadrant', quadrant: 'SW', decimalDegrees: 10.5 })).toBe(190.5);
  });
});

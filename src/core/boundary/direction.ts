// Pure direction conversion for boundary courses.
//
// Canonical direction is decimal degrees, north azimuth, clockwise from north.
// Domain: 0 <= A < 360. Raw north azimuth input accepts exactly 360 and
// normalizes it to 0.
//
// Cardinal bearing display rule:
//   0 is N, 90 is E, 180 is S, and 270 is W.
// Input and output domains are intentionally asymmetric. Raw deed input accepts
// quadrant bearing angles in 0 <= d <= 90 because deeds commonly write due east
// and west as 90-degree quadrant bearings. Formatted output still emits E and W
// as cardinal bearings and never emits a 90-degree quadrant bearing.
//
// Fractional input may appear only in the last supplied DMS unit. Decimal
// degrees cannot also supply minutes or seconds, and decimal minutes cannot
// also supply seconds. Those mixed forms are treated as typos, not directions.
//
// Formatted bearing display is lossy at the default SS.SS seconds level by
// design. Canonical values must never be reconstructed by parsing formatted
// display text. Formatted output is for display only.

export type BearingQuadrant = 'NE' | 'SE' | 'SW' | 'NW';
export type CardinalDirection = 'N' | 'E' | 'S' | 'W';

export interface DmsInput {
  degrees: number;
  minutes?: number;
  seconds?: number;
}

export interface QuadrantBearingInput extends DmsInput {
  quadrant: BearingQuadrant;
}

export interface QuadrantBearing {
  kind: 'quadrant';
  quadrant: BearingQuadrant;
  decimalDegrees: number;
}

export interface CardinalBearing {
  kind: 'cardinal';
  cardinal: CardinalDirection;
}

export type Bearing = QuadrantBearing | CardinalBearing;

const NORTH_AZIMUTH_DISPLAY_PATTERN = /^-?\d+(?:\.\d+)?$/;
const QUADRANT_BEARING_DISPLAY_PATTERN =
  /^(N|S)\s+(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?)?\s+(E|W)$/;

export function dmsToDecimalDegrees(input: DmsInput): number {
  validateDms(input);
  return input.degrees + (input.minutes ?? 0) / 60 + (input.seconds ?? 0) / 3600;
}

export function canonicalFromNorthAzimuth(azimuthDegrees: number): number {
  if (!Number.isFinite(azimuthDegrees)) {
    throw new Error('north azimuth must be finite');
  }
  if (azimuthDegrees < 0 || azimuthDegrees > 360) {
    throw new Error('north azimuth must be in the range 0 <= A <= 360');
  }
  return azimuthDegrees === 360 ? 0 : azimuthDegrees;
}

export function northAzimuthFromCanonical(canonical: number): number {
  return canonicalFromNorthAzimuth(canonical);
}

export function canonicalFromQuadrantBearing(input: QuadrantBearingInput): number {
  validateQuadrant(input.quadrant);
  const decimalDegrees = dmsToDecimalDegrees(input);
  validateBearingAngle(decimalDegrees);
  const angleSeconds = dmsToTotalSeconds(input);

  switch (input.quadrant) {
    case 'NE':
      return angleSeconds / 3600;
    case 'SE':
      return normalizeCanonical((180 * 3600 - angleSeconds) / 3600);
    case 'SW':
      return normalizeCanonical((180 * 3600 + angleSeconds) / 3600);
    case 'NW':
      return normalizeCanonical((360 * 3600 - angleSeconds) / 3600);
  }
}

export function canonicalFromBearing(input: Bearing | QuadrantBearingInput): number {
  if ('kind' in input && input.kind === 'cardinal') {
    return canonicalFromCardinal(input.cardinal);
  }
  if ('kind' in input && input.kind === 'quadrant') {
    return canonicalFromQuadrantBearing({ quadrant: input.quadrant, degrees: input.decimalDegrees });
  }
  return canonicalFromQuadrantBearing(input);
}

export function bearingFromCanonical(canonical: number): Bearing {
  const azimuth = northAzimuthFromCanonical(canonical);

  if (azimuth === 0) return { kind: 'cardinal', cardinal: 'N' };
  if (azimuth === 90) return { kind: 'cardinal', cardinal: 'E' };
  if (azimuth === 180) return { kind: 'cardinal', cardinal: 'S' };
  if (azimuth === 270) return { kind: 'cardinal', cardinal: 'W' };

  if (azimuth < 90) return { kind: 'quadrant', quadrant: 'NE', decimalDegrees: azimuth };
  if (azimuth < 180) return { kind: 'quadrant', quadrant: 'SE', decimalDegrees: 180 - azimuth };
  if (azimuth < 270) return { kind: 'quadrant', quadrant: 'SW', decimalDegrees: azimuth - 180 };
  return { kind: 'quadrant', quadrant: 'NW', decimalDegrees: 360 - azimuth };
}

export function formatNorthAzimuth(canonical: number): string {
  return formatDecimal(northAzimuthFromCanonical(canonical));
}

export function formatBearing(canonical: number, secondsDecimalPlaces = 2): string {
  const bearing = bearingFromCanonical(canonical);
  if (bearing.kind === 'cardinal') return bearing.cardinal;

  const dms = decimalDegreesToDms(bearing.decimalDegrees);
  const first = bearing.quadrant[0]!;
  const second = bearing.quadrant[1]!;
  return `${first} ${formatDms(dms, secondsDecimalPlaces)} ${second}`;
}

export function parseNorthAzimuthDisplay(raw: string): number {
  const text = raw.trim();
  if (!NORTH_AZIMUTH_DISPLAY_PATTERN.test(text)) {
    throw new Error('north azimuth display must be a plain decimal number');
  }
  const value = Number(text);
  if (!Number.isFinite(value)) {
    throw new Error('north azimuth display must be a finite number');
  }
  return canonicalFromNorthAzimuth(value);
}

export function parseBearingDisplay(raw: string): number {
  const text = raw.trim().toUpperCase();
  if (text === 'N' || text === 'E' || text === 'S' || text === 'W') {
    return canonicalFromCardinal(text);
  }

  const match = QUADRANT_BEARING_DISPLAY_PATTERN.exec(text);
  if (!match) {
    throw new Error('bearing display must be a quadrant bearing or cardinal');
  }

  const first = match[1]!;
  const degrees = Number(match[2]!);
  const minutes = match[3] === undefined ? undefined : Number(match[3]);
  const seconds = match[4] === undefined ? undefined : Number(match[4]);
  const second = match[5]!;
  const quadrant = `${first}${second}` as BearingQuadrant;

  return canonicalFromQuadrantBearing({ quadrant, degrees, minutes, seconds });
}

export function validateDms(input: DmsInput): void {
  if (!Number.isFinite(input.degrees) || input.degrees < 0) {
    throw new Error('DMS degrees must be finite and nonnegative');
  }
  if (input.minutes !== undefined && !Number.isInteger(input.degrees)) {
    throw new Error('DMS degrees must be an integer when minutes or seconds are supplied');
  }
  if (input.minutes === undefined && input.seconds !== undefined) {
    throw new Error('DMS seconds require minutes');
  }
  if (!Number.isFinite(input.minutes ?? 0) || (input.minutes ?? 0) < 0 || (input.minutes ?? 0) >= 60) {
    throw new Error('DMS minutes must be in the range 0 <= minutes < 60');
  }
  if (input.seconds !== undefined && !Number.isInteger(input.minutes ?? 0)) {
    throw new Error('DMS minutes must be an integer when seconds are supplied');
  }
  if (!Number.isFinite(input.seconds ?? 0) || (input.seconds ?? 0) < 0 || (input.seconds ?? 0) >= 60) {
    throw new Error('DMS seconds must be in the range 0 <= seconds < 60');
  }
}

export function validateQuadrantBearingInput(input: QuadrantBearingInput): void {
  validateQuadrant(input.quadrant);
  validateBearingAngle(dmsToDecimalDegrees(input));
}

function canonicalFromCardinal(cardinal: CardinalDirection): number {
  switch (cardinal) {
    case 'N':
      return 0;
    case 'E':
      return 90;
    case 'S':
      return 180;
    case 'W':
      return 270;
  }
}

function validateQuadrant(quadrant: string): asserts quadrant is BearingQuadrant {
  if (quadrant !== 'NE' && quadrant !== 'SE' && quadrant !== 'SW' && quadrant !== 'NW') {
    throw new Error('bearing quadrant must be NE, SE, SW, or NW');
  }
}

function validateBearingAngle(decimalDegrees: number): void {
  if (!Number.isFinite(decimalDegrees) || decimalDegrees < 0 || decimalDegrees > 90) {
    throw new Error('bearing angle must be in the range 0 <= d <= 90');
  }
}

function normalizeCanonical(value: number): number {
  if (value === 360 || value === 0) return 0;
  return value;
}

function decimalDegreesToDms(decimalDegrees: number): Required<DmsInput> {
  const degrees = Math.floor(decimalDegrees);
  const minuteValue = (decimalDegrees - degrees) * 60;
  const minutes = Math.floor(minuteValue);
  const seconds = (minuteValue - minutes) * 60;
  return { degrees, minutes, seconds };
}

function dmsToTotalSeconds(input: DmsInput): number {
  return input.degrees * 3600 + (input.minutes ?? 0) * 60 + (input.seconds ?? 0);
}

function formatDms(dms: Required<DmsInput>, secondsDecimalPlaces: number): string {
  return `${pad2(dms.degrees)}-${pad2(dms.minutes)}-${formatSeconds(dms.seconds, secondsDecimalPlaces)}`;
}

function formatSeconds(seconds: number, decimalPlaces: number): string {
  const fixed = seconds.toFixed(decimalPlaces);
  const [whole, fraction] = fixed.split('.');
  const paddedWhole = pad2(Number(whole));
  return fraction ? `${paddedWhole}.${fraction}` : paddedWhole;
}

function formatDecimal(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

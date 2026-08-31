export type BoundaryId = string;
export type BoundaryCourseId = string;
export type BoundaryDirectionMode = 'bearing' | 'azimuth';
export type BoundaryCourseLabelMode =
  | 'none'
  | 'number'
  | 'direction'
  | 'distance'
  | 'direction-distance'
  | 'number-direction-distance';
export type BoundaryCourseLayer = 'BOUNDARY' | 'REFERENCE';

type BoundaryCourseLabelModeAssignable<T extends BoundaryCourseLabelMode> = T;

export type BoundaryCourseLabelModeCompileChecks = [
  BoundaryCourseLabelModeAssignable<'none'>,
  BoundaryCourseLabelModeAssignable<'number'>,
  BoundaryCourseLabelModeAssignable<'direction'>,
  BoundaryCourseLabelModeAssignable<'distance'>,
  BoundaryCourseLabelModeAssignable<'direction-distance'>,
  BoundaryCourseLabelModeAssignable<'number-direction-distance'>,
];

// @ts-expect-error label modes are a closed union.
export type BoundaryCourseLabelModeRejectsUnexpected = BoundaryCourseLabelModeAssignable<'bearing-distance'>;

export interface BoundarySheetPoint {
  x: number;
  y: number;
}

export interface BoundaryMonument {
  typeId: string;
  description?: string;
}

export interface BoundaryTie {
  monument: BoundaryMonument;
  direction: number;
  distance: number;
}

export interface BoundaryCourse {
  id: BoundaryCourseId;
  direction: number;
  distance: number;
  layer: BoundaryCourseLayer;
  monument?: BoundaryMonument;
}

export interface Boundary {
  id: BoundaryId;
  name: string;
  pobSheetPx: BoundarySheetPoint;
  pobMonument?: BoundaryMonument;
  tie?: BoundaryTie;
  courses: BoundaryCourse[];
  directionMode: BoundaryDirectionMode;
  labelMode: BoundaryCourseLabelMode;
  visible: boolean;
  colour: string;
  opacity: number;
}

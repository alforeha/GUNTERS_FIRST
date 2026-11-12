export type PresentationCameraMode = 'orbit' | 'top';

/** Survey-world coordinates. This local authoring preset is private, not a public asset. */
export interface PresentationCamera {
  mode: PresentationCameraMode;
  positionWorld: [number, number, number];
  targetWorld: [number, number, number];
  /** Perspective field of view for orbit, or vertical world span for top. */
  framing: number;
}

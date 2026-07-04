export type ClimbResult = "none" | "level2" | "level3" | "failed";

export interface StartingPosition {
  x: number; // 0-1 fraction of the field diagram width
  y: number; // 0-1 fraction of the field diagram height
  rotation: number; // degrees, 0-360 clockwise from "up" — direction the robot's front (intake) faces
}

export interface Auto2026 {
  mobility: boolean;
  fuelScored: number;
  level1Climb: boolean;
  startingPosition: StartingPosition | null;
}

export interface Teleop2026 {
  fuelScored: number;
  playedDefense: boolean;
  wasDisabled: boolean;
}

export interface Endgame2026 {
  climbResult: ClimbResult;
}

export interface PitCapabilities2026 {
  drivetrainType: string;
  weightLbs: number;
  lengthIn: number;
  widthIn: number;
  gamePieceHandling: string;
  autoCapabilities: string;
  notes: string;
  hopperCapacity: number | null;
  noHopper: boolean;
}

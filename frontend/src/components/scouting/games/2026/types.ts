export type ClimbResult = "none" | "level2" | "level3" | "failed";

export interface Auto2026 {
  mobility: boolean;
  fuelScored: number;
  level1Climb: boolean;
}

export interface Teleop2026 {
  fuelScored: number;
  playedDefense: boolean;
  wasDisabled: boolean;
}

export interface Endgame2026 {
  climbResult: ClimbResult;
}

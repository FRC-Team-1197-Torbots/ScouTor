import type { Auto2026, Endgame2026, Teleop2026 } from "./types";

export const DEFAULT_AUTO: Auto2026 = {
  mobility: false,
  fuelScored: 0,
  level1Climb: false,
  startingPosition: null,
};
export const DEFAULT_TELEOP: Teleop2026 = { fuelScored: 0, playedDefense: false, wasDisabled: false };
export const DEFAULT_ENDGAME: Endgame2026 = { climbResult: "none" };

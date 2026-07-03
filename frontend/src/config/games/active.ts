import gameConfig2026 from "./2026.json";
import PhaseAuto2026 from "../../components/scouting/games/2026/PhaseAuto";
import PhaseTeleop2026 from "../../components/scouting/games/2026/PhaseTeleop";
import PhaseEndgame2026 from "../../components/scouting/games/2026/PhaseEndgame";
import PreMatchExtra2026 from "../../components/scouting/games/2026/PreMatchExtra2026";
import PitFields2026 from "../../components/scouting/games/2026/PitFields2026";
import {
  DEFAULT_AUTO as DEFAULT_AUTO_2026,
  DEFAULT_TELEOP as DEFAULT_TELEOP_2026,
  DEFAULT_ENDGAME as DEFAULT_ENDGAME_2026,
  DEFAULT_PIT as DEFAULT_PIT_2026,
} from "../../components/scouting/games/2026/defaults";

export type {
  Auto2026 as ActiveAuto,
  Teleop2026 as ActiveTeleop,
  Endgame2026 as ActiveEndgame,
  ClimbResult as ActiveClimbResult,
  PitCapabilities2026 as ActivePit,
} from "../../components/scouting/games/2026/types";

export const ACTIVE_SEASON = 2026;
export const activeGameConfig = gameConfig2026;

export const PhaseAuto = PhaseAuto2026;
export const PhaseTeleop = PhaseTeleop2026;
export const PhaseEndgame = PhaseEndgame2026;
// Season-specific fields shown on the generic Pre-Match tab (e.g. auto
// starting position) — kept separate so PreMatch.tsx stays season-agnostic.
export const PreMatchExtra = PreMatchExtra2026;
export const PitFields = PitFields2026;

export const DEFAULT_AUTO = DEFAULT_AUTO_2026;
export const DEFAULT_TELEOP = DEFAULT_TELEOP_2026;
export const DEFAULT_ENDGAME = DEFAULT_ENDGAME_2026;
export const DEFAULT_PIT = DEFAULT_PIT_2026;

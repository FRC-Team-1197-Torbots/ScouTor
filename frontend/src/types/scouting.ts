export type Alliance = "red" | "blue";
export type AlliancePosition = 1 | 2 | 3;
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

export interface MatchScoutingRecord {
  // Season-invariant
  eventKey: string;
  matchNumber: number;
  teamNumber: number;
  alliance: Alliance;
  alliancePosition: AlliancePosition;
  scoutName: string;
  timestamp: string;
  source: "human";
  confidence: 1;
  season: 2026;
  // Season-specific (REBUILT 2026)
  auto: Auto2026;
  teleop: Teleop2026;
  endgame: Endgame2026;
  notes: string;
}

export interface QueuedRecord {
  id: string;
  createdAt: string;
  record: MatchScoutingRecord;
  synced: boolean;
}

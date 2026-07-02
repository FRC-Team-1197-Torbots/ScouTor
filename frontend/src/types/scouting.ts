import type { ActiveAuto, ActiveEndgame, ActiveTeleop } from "../config/games/active";

export type MatchTimerPhase = "auto" | "teleop" | "endgame";

export interface ScoringEvent {
  type: string;
  timestamp: number;          // seconds from match start
  phase: MatchTimerPhase;
  value?: number | string;
}

export type Alliance = "red" | "blue";
export type AlliancePosition = 1 | 2 | 3;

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
  season: number;
  // Season-specific — shape defined by the active season's game module
  auto: ActiveAuto;
  teleop: ActiveTeleop;
  endgame: ActiveEndgame;
  notes: string;
  timeline: ScoringEvent[];
  matchStartedAt: string | null;  // ISO timestamp when START was pressed; null if timer not used
}

export interface QueuedRecord {
  id: string;
  createdAt: string;
  record: MatchScoutingRecord;
  synced: boolean;
}

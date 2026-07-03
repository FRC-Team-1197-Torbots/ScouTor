import type { ActivePit } from "../config/games/active";

export interface PitScoutingRecord {
  clientId: string;
  eventKey: string;
  teamNumber: number;
  scoutName: string;
  timestamp: string;
  source: "human";
  confidence: 1;
  season: number;
  pit: ActivePit;
}

export interface QueuedPitRecord {
  id: string;
  createdAt: string;
  record: PitScoutingRecord;
  photo: Blob | null;
  synced: boolean;
}

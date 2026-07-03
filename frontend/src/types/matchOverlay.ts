export interface TeamMatchScore {
  teamNumber: number;
  alliance: "red" | "blue";
  alliancePosition: number;
  source: string;
  confidence: number;
  points: [number, number][]; // (timestamp, cumulativeScore) knot points
  finalScore: number;
  auto: Record<string, unknown>;
  teleop: Record<string, unknown>;
  endgame: Record<string, unknown>;
}

export interface MatchScoutingOverlay {
  eventKey: string;
  matchNumber: number;
  teams: TeamMatchScore[];
}

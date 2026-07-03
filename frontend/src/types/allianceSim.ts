export interface RankingEntry {
  teamNumber: number;
  compositeScore: number;
  epaTotalPoints: number;
  epaNormalized: number;
  scoutedAvgPoints: number | null;
  tbaQualRank: number | null;
  tbaWinRate: number;
  projectedFinalRps: number;
  projectedRank: number;
}

export interface AllianceSlot {
  seed: number;
  captain: number;
  picks: number[];
}

export type ScenarioMethod = "auto" | "user_edited";

export interface Scenario {
  id: number;
  eventKey: string;
  name: string;
  createdAt: string;
  method: ScenarioMethod;
  rankingSnapshot: RankingEntry[];
  alliances: AllianceSlot[];
}

export interface GenerateResult {
  rankings: RankingEntry[];
  alliances: AllianceSlot[];
}

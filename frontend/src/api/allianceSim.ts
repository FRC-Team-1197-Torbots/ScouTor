import type {
  AllianceSlot,
  GenerateResult,
  RankingEntry,
  Scenario,
  ScenarioMethod,
} from "../types/allianceSim";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface RankingEntryRaw {
  team_number: number;
  composite_score: number;
  epa_total_points: number;
  epa_normalized: number;
  scouted_avg_points: number | null;
  tba_qual_rank: number | null;
  tba_win_rate: number;
  projected_final_rps: number;
  projected_rank: number;
}

interface AllianceSlotRaw {
  seed: number;
  captain: number;
  picks: number[];
}

interface ScenarioRaw {
  id: number;
  event_key: string;
  name: string;
  created_at: string;
  method: ScenarioMethod;
  ranking_snapshot: RankingEntryRaw[];
  alliances: AllianceSlotRaw[];
}

function toRankingEntry(raw: RankingEntryRaw): RankingEntry {
  return {
    teamNumber: raw.team_number,
    compositeScore: raw.composite_score,
    epaTotalPoints: raw.epa_total_points,
    epaNormalized: raw.epa_normalized,
    scoutedAvgPoints: raw.scouted_avg_points,
    tbaQualRank: raw.tba_qual_rank,
    tbaWinRate: raw.tba_win_rate,
    projectedFinalRps: raw.projected_final_rps,
    projectedRank: raw.projected_rank,
  };
}

function toAllianceSlot(raw: AllianceSlotRaw): AllianceSlot {
  return { seed: raw.seed, captain: raw.captain, picks: raw.picks };
}

function toScenario(raw: ScenarioRaw): Scenario {
  return {
    id: raw.id,
    eventKey: raw.event_key,
    name: raw.name,
    createdAt: raw.created_at,
    method: raw.method,
    rankingSnapshot: raw.ranking_snapshot.map(toRankingEntry),
    alliances: raw.alliances.map(toAllianceSlot),
  };
}

export async function fetchRankings(eventKey: string): Promise<RankingEntry[]> {
  const response = await fetch(`${API_BASE}/api/alliance-sim/${eventKey}/rankings`);
  if (!response.ok) {
    throw new Error(`Failed to fetch rankings: ${response.status}`);
  }
  const data: RankingEntryRaw[] = await response.json();
  return data.map(toRankingEntry);
}

export async function generateScenario(
  eventKey: string,
  numAlliances = 8,
  picksPerAlliance = 2,
): Promise<GenerateResult> {
  const params = new URLSearchParams({
    num_alliances: String(numAlliances),
    picks_per_alliance: String(picksPerAlliance),
  });
  const response = await fetch(
    `${API_BASE}/api/alliance-sim/${eventKey}/generate?${params}`,
    { method: "POST" },
  );
  if (!response.ok) {
    throw new Error(`Failed to generate scenario: ${response.status}`);
  }
  const data: { rankings: RankingEntryRaw[]; alliances: AllianceSlotRaw[] } =
    await response.json();
  return {
    rankings: data.rankings.map(toRankingEntry),
    alliances: data.alliances.map(toAllianceSlot),
  };
}

export async function saveScenario(
  eventKey: string,
  name: string,
  method: ScenarioMethod,
  rankingSnapshot: RankingEntry[],
  alliances: AllianceSlot[],
): Promise<Scenario> {
  const response = await fetch(`${API_BASE}/api/alliance-sim/${eventKey}/scenarios`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      method,
      ranking_snapshot: rankingSnapshot.map((r) => ({
        team_number: r.teamNumber,
        composite_score: r.compositeScore,
        epa_total_points: r.epaTotalPoints,
        epa_normalized: r.epaNormalized,
        scouted_avg_points: r.scoutedAvgPoints,
        tba_qual_rank: r.tbaQualRank,
        tba_win_rate: r.tbaWinRate,
        projected_final_rps: r.projectedFinalRps,
        projected_rank: r.projectedRank,
      })),
      alliances: alliances.map((a) => ({ seed: a.seed, captain: a.captain, picks: a.picks })),
    }),
  });
  if (!response.ok) {
    throw new Error(`Failed to save scenario: ${response.status}`);
  }
  const data: ScenarioRaw = await response.json();
  return toScenario(data);
}

export async function fetchScenarios(eventKey: string): Promise<Scenario[]> {
  const response = await fetch(`${API_BASE}/api/alliance-sim/${eventKey}/scenarios`);
  if (!response.ok) {
    throw new Error(`Failed to fetch scenarios: ${response.status}`);
  }
  const data: ScenarioRaw[] = await response.json();
  return data.map(toScenario);
}

export async function deleteScenario(scenarioId: number): Promise<void> {
  const response = await fetch(`${API_BASE}/api/alliance-sim/scenarios/${scenarioId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(`Failed to delete scenario: ${response.status}`);
  }
}

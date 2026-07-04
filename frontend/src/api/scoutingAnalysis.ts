import type { MatchScoreSeries, TeamScoringTimeline } from "../types/teamScoring";
import type { MatchScoutingOverlay, TeamMatchScore } from "../types/matchOverlay";
import type { ShotLocation } from "../types/shotLocations";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface MatchScoreSeriesRaw {
  match_number: number;
  points: [number, number][];
}

interface TeamScoringTimelineRaw {
  team_number: number;
  event_key: string;
  match_count: number;
  time_grid: number[];
  mean_score: number[];
  stddev_score: number[];
  matches: MatchScoreSeriesRaw[];
}

function toMatchScoreSeries(raw: MatchScoreSeriesRaw): MatchScoreSeries {
  return { matchNumber: raw.match_number, points: raw.points };
}

export async function fetchTeamScoringTimeline(
  eventKey: string,
  teamNumber: number,
): Promise<TeamScoringTimeline> {
  const params = new URLSearchParams({ event_key: eventKey });
  const response = await fetch(
    `${API_BASE}/api/scouting/team/${teamNumber}/scoring-timeline?${params}`,
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch team scoring timeline: ${response.status}`);
  }
  const data: TeamScoringTimelineRaw = await response.json();
  return {
    teamNumber: data.team_number,
    eventKey: data.event_key,
    matchCount: data.match_count,
    timeGrid: data.time_grid,
    meanScore: data.mean_score,
    stddevScore: data.stddev_score,
    matches: data.matches.map(toMatchScoreSeries),
  };
}

interface TeamMatchScoreRaw {
  team_number: number;
  alliance: "red" | "blue";
  alliance_position: number;
  source: string;
  confidence: number;
  points: [number, number][];
  final_score: number;
  auto: Record<string, unknown>;
  teleop: Record<string, unknown>;
  endgame: Record<string, unknown>;
}

interface MatchScoutingOverlayRaw {
  event_key: string;
  match_number: number;
  teams: TeamMatchScoreRaw[];
}

function toTeamMatchScore(raw: TeamMatchScoreRaw): TeamMatchScore {
  return {
    teamNumber: raw.team_number,
    alliance: raw.alliance,
    alliancePosition: raw.alliance_position,
    source: raw.source,
    confidence: raw.confidence,
    points: raw.points,
    finalScore: raw.final_score,
    auto: raw.auto,
    teleop: raw.teleop,
    endgame: raw.endgame,
  };
}

export async function fetchMatchScoutingOverlay(
  eventKey: string,
  matchNumber: number,
): Promise<MatchScoutingOverlay> {
  const params = new URLSearchParams({ event_key: eventKey });
  const response = await fetch(
    `${API_BASE}/api/scouting/match/${matchNumber}/overlay?${params}`,
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch match scouting overlay: ${response.status}`);
  }
  const data: MatchScoutingOverlayRaw = await response.json();
  return {
    eventKey: data.event_key,
    matchNumber: data.match_number,
    teams: data.teams.map(toTeamMatchScore),
  };
}

interface ShotLocationRaw {
  match_number: number;
  x: number;
  y: number;
  fraction: number;
  balls: number;
}

export async function fetchShotLocations(
  eventKey: string,
  teamNumber: number,
): Promise<ShotLocation[]> {
  const params = new URLSearchParams({ event_key: eventKey });
  const response = await fetch(
    `${API_BASE}/api/scouting/team/${teamNumber}/shot-locations?${params}`,
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch shot locations: ${response.status}`);
  }
  const data: ShotLocationRaw[] = await response.json();
  return data.map((raw) => ({
    matchNumber: raw.match_number,
    x: raw.x,
    y: raw.y,
    fraction: raw.fraction,
    balls: raw.balls,
  }));
}

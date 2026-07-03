import type { MatchScoreSeries, TeamScoringTimeline } from "../types/teamScoring";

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

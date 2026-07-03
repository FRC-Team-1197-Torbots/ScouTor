import type { MatchScoutingRecord } from "../types/scouting";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface SubmitResponse {
  id: string;
  queued: boolean;
  message: string;
}

function toSnakeCase(record: MatchScoutingRecord): object {
  return {
    event_key: record.eventKey,
    match_number: record.matchNumber,
    team_number: record.teamNumber,
    alliance: record.alliance,
    alliance_position: record.alliancePosition,
    scout_name: record.scoutName,
    timestamp: record.timestamp,
    source: record.source,
    confidence: record.confidence,
    season: record.season,
    auto: {
      mobility: record.auto.mobility,
      fuel_scored: record.auto.fuelScored,
      level1_climb: record.auto.level1Climb,
      starting_position: record.auto.startingPosition,
    },
    teleop: {
      fuel_scored: record.teleop.fuelScored,
      played_defense: record.teleop.playedDefense,
      was_disabled: record.teleop.wasDisabled,
    },
    endgame: {
      climb_result: record.endgame.climbResult,
    },
    notes: record.notes,
    timeline: record.timeline.map((ev) => ({
      type: ev.type,
      timestamp: ev.timestamp,
      phase: ev.phase,
      value: ev.value ?? null,
    })),
    match_started_at: record.matchStartedAt,
  };
}

export async function submitMatchRecord(record: MatchScoutingRecord): Promise<SubmitResponse> {
  const response = await fetch(`${API_BASE}/api/scouting/match`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toSnakeCase(record)),
  });
  if (!response.ok) {
    throw new Error(`Failed to submit record: ${response.status}`);
  }
  return response.json();
}

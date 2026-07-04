import type { PitScoutingRecord } from "../types/pitScouting";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export interface PitSubmitResponse {
  id: string;
  client_id: string;
  event_key: string;
  team_number: number;
  photo_status: "pending" | "captured";
  photo_url: string | null;
  pit: Record<string, unknown> | null;
}

function toSnakeCase(record: PitScoutingRecord): object {
  return {
    client_id: record.clientId,
    event_key: record.eventKey,
    team_number: record.teamNumber,
    scout_name: record.scoutName,
    timestamp: record.timestamp,
    source: record.source,
    confidence: record.confidence,
    season: record.season,
    pit: {
      drivetrain_type: record.pit.drivetrainType,
      weight_lbs: record.pit.weightLbs,
      length_in: record.pit.lengthIn,
      width_in: record.pit.widthIn,
      game_piece_handling: record.pit.gamePieceHandling,
      auto_capabilities: record.pit.autoCapabilities,
      notes: record.pit.notes,
      hopper_capacity: record.pit.hopperCapacity,
      no_hopper: record.pit.noHopper,
    },
  };
}

export async function submitPitRecord(
  record: PitScoutingRecord,
  photo: Blob | null
): Promise<PitSubmitResponse> {
  const formData = new FormData();
  formData.append("record", JSON.stringify(toSnakeCase(record)));
  if (photo) {
    formData.append("photo", photo, "robot.jpg");
  }
  const response = await fetch(`${API_BASE}/api/pit/records`, {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    throw new Error(`Failed to submit pit record: ${response.status}`);
  }
  return response.json();
}

export async function fetchPitRecords(
  eventKey: string,
  teamNumber?: number
): Promise<PitSubmitResponse[]> {
  const params = new URLSearchParams({ event_key: eventKey });
  if (teamNumber !== undefined) params.set("team_number", String(teamNumber));
  const response = await fetch(`${API_BASE}/api/pit/records?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch pit records: ${response.status}`);
  }
  return response.json();
}

export function pitPhotoUrl(photoUrl: string): string {
  return `${API_BASE}${photoUrl}`;
}

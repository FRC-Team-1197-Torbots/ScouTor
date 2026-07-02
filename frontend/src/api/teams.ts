import type { FRCTeam } from "../types/team";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export async function fetchTeamsByEvent(year: number, eventKey: string): Promise<FRCTeam[]> {
  const response = await fetch(`${API_BASE}/api/events/${year}/${eventKey}/teams`);
  if (!response.ok) {
    throw new Error(`Failed to fetch teams: ${response.status}`);
  }
  const data: Array<{
    key: string;
    team_number: number;
    nickname: string | null;
    city: string | null;
    state_prov: string | null;
    country: string | null;
  }> = await response.json();

  return data.map((t) => ({
    key: t.key,
    teamNumber: t.team_number,
    nickname: t.nickname,
    city: t.city,
    stateProv: t.state_prov,
    country: t.country,
  }));
}

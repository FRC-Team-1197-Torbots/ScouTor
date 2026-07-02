import type { FRCEvent } from "../types/event";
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

export async function fetchTeamEvents(teamKey: string, year: number): Promise<FRCEvent[]> {
  const response = await fetch(`${API_BASE}/api/teams/${teamKey}/events/${year}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch team events: ${response.status}`);
  }
  const data: Array<{
    key: string;
    name: string;
    year: number;
    start_date: string;
    end_date: string;
    city: string | null;
    state_prov: string | null;
    country: string | null;
    week: number | null;
    event_type: number | null;
  }> = await response.json();

  return data.map((ev) => ({
    key: ev.key,
    name: ev.name,
    year: ev.year,
    startDate: ev.start_date,
    endDate: ev.end_date,
    location: [ev.city, ev.state_prov, ev.country].filter(Boolean).join(", "),
    week: ev.week ?? null,
    stateProv: ev.state_prov ?? null,
    eventType: ev.event_type ?? null,
  }));
}

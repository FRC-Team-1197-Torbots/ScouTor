import type { FRCEvent } from "../types/event";
import type { FRCMatch } from "../types/match";
import { toFRCMatch } from "./matches";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface TBAEventRaw {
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
}

export async function fetchEventsByYear(year: number): Promise<FRCEvent[]> {
  const response = await fetch(`${API_BASE}/api/events/${year}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch events: ${response.status}`);
  }
  const data: TBAEventRaw[] = await response.json();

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

export async function fetchTeamMatches(
  year: number,
  eventKey: string,
  teamNumber: number,
): Promise<FRCMatch[]> {
  const response = await fetch(
    `${API_BASE}/api/events/${year}/${eventKey}/teams/${teamNumber}/matches`,
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch team matches: ${response.status}`);
  }
  const data = await response.json();
  return data.map(toFRCMatch);
}

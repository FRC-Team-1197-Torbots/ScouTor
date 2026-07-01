import type { FRCEvent } from "../types/event";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export async function fetchEventsByYear(year: number): Promise<FRCEvent[]> {
  const response = await fetch(`${API_BASE}/api/events/${year}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch events: ${response.status}`);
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
  }> = await response.json();

  return data.map((ev) => ({
    key: ev.key,
    name: ev.name,
    year: ev.year,
    startDate: ev.start_date,
    endDate: ev.end_date,
    location: [ev.city, ev.state_prov, ev.country].filter(Boolean).join(", "),
  }));
}

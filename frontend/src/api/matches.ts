import type { FRCMatch } from "../types/match";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface TBAMatchRaw {
  key: string;
  event_key: string;
  comp_level: "qm" | "sf" | "f";
  match_number: number;
  set_number: number;
  winning_alliance: string | null;
  actual_time: number | null;
  videos: { type: string; key: string }[];
  alliances: {
    red: { team_keys: string[] };
    blue: { team_keys: string[] };
  } | null;
}

export function toFRCMatch(d: TBAMatchRaw): FRCMatch {
  return {
    key: d.key,
    eventKey: d.event_key,
    compLevel: d.comp_level,
    matchNumber: d.match_number,
    setNumber: d.set_number,
    winningAlliance: d.winning_alliance,
    actualTime: d.actual_time,
    videos: d.videos,
    alliances: d.alliances
      ? {
          red: { teamKeys: d.alliances.red.team_keys },
          blue: { teamKeys: d.alliances.blue.team_keys },
        }
      : null,
  };
}

export async function fetchMatch(matchKey: string): Promise<FRCMatch> {
  const response = await fetch(`${API_BASE}/api/matches/${matchKey}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch match: ${response.status}`);
  }
  return toFRCMatch(await response.json());
}

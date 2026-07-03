import type { FRCMatch } from "../types/match";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

export async function fetchMatch(matchKey: string): Promise<FRCMatch> {
  const response = await fetch(`${API_BASE}/api/matches/${matchKey}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch match: ${response.status}`);
  }
  const d = await response.json();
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

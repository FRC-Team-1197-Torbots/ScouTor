export interface MatchVideo {
  type: string;
  key: string;
}

export interface MatchAlliance {
  teamKeys: string[]; // e.g. "frc1234"
}

export interface MatchAlliances {
  red: MatchAlliance;
  blue: MatchAlliance;
}

export interface FRCMatch {
  key: string;
  eventKey: string;
  compLevel: "qm" | "sf" | "f";
  matchNumber: number;
  setNumber: number;
  winningAlliance: string | null;
  actualTime: number | null;  // unix timestamp; null = not yet played
  videos: MatchVideo[];
  alliances: MatchAlliances | null;
}

export function isCompleted(match: FRCMatch): boolean {
  return match.actualTime !== null;
}

export function youtubeId(match: FRCMatch): string | null {
  return match.videos.find((v) => v.type === "youtube")?.key ?? null;
}

// Team numbers for both alliances in this match, e.g. for restricting the
// pre-match team picker to the teams actually scheduled to play.
export function matchTeamNumbers(match: FRCMatch): number[] {
  if (!match.alliances) return [];
  const keys = [...match.alliances.red.teamKeys, ...match.alliances.blue.teamKeys];
  return keys.map((k) => parseInt(k.replace("frc", ""), 10)).filter((n) => !isNaN(n));
}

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

// Team numbers for one alliance in this match, in driver-station order
// (index 0 = position 1, etc — this is TBA's per-match team_keys order,
// not the elimination-alliance seed/pick order). Used to restrict the
// pre-match team picker to the teams actually scheduled to play, and to
// derive alliance position once a team is picked.
export function matchAllianceTeamNumbers(match: FRCMatch, alliance: "red" | "blue"): number[] {
  if (!match.alliances) return [];
  return match.alliances[alliance].teamKeys
    .map((k) => parseInt(k.replace("frc", ""), 10))
    .filter((n) => !isNaN(n));
}

// Short human label for a match, e.g. "Qual 5", "SF 1-1", "Final 1".
export function matchLabel(match: FRCMatch): string {
  if (match.compLevel === "qm") return `Qual ${match.matchNumber}`;
  if (match.compLevel === "f") return `Final ${match.matchNumber}`;
  return `SF ${match.matchNumber}-${match.setNumber}`;
}

export interface MatchVideo {
  type: string;
  key: string;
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
}

export function isCompleted(match: FRCMatch): boolean {
  return match.actualTime !== null;
}

export function youtubeId(match: FRCMatch): string | null {
  return match.videos.find((v) => v.type === "youtube")?.key ?? null;
}

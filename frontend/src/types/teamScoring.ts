export interface MatchScoreSeries {
  matchNumber: number;
  points: [number, number][]; // (timestamp, cumulativeScore) knot points
}

export interface TeamScoringTimeline {
  teamNumber: number;
  eventKey: string;
  matchCount: number;
  timeGrid: number[];
  meanScore: number[];
  stddevScore: number[];
  matches: MatchScoreSeries[];
}

import type { Alliance } from "./scouting";

export type MatchPhase = "auto" | "teleop" | "endgame";

export interface PathPoint {
  x: number;
  y: number;
}

export interface PathStroke {
  id: string;
  points: PathPoint[];
}

export interface RobotPosition {
  teamNumber: number;
  alliance: Alliance;
  x: number; // 0-1 fraction of the full field diagram width
  y: number; // 0-1 fraction of the full field diagram height
  rotation: number; // degrees, 0-360 clockwise from "up"
  paths: PathStroke[];
}

export interface MatchStrategyPlan {
  matchKey: string;
  eventKey: string;
  auto: RobotPosition[];
  teleop: RobotPosition[];
  endgame: RobotPosition[];
  notes: string;
  updatedAt: string | null;
}

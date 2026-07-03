import type { Alliance } from "./scouting";

export interface RobotPosition {
  teamNumber: number;
  alliance: Alliance;
  x: number; // 0-1 fraction of the full field diagram width
  y: number; // 0-1 fraction of the full field diagram height
  rotation: number; // degrees, 0-360 clockwise from "up"
}

export interface MatchStrategyPlan {
  matchKey: string;
  eventKey: string;
  robotPositions: RobotPosition[];
  notes: string;
  updatedAt: string | null;
}

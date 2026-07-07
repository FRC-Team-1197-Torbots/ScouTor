import type { MatchStrategyPlan, PathStroke, RobotPosition } from "../types/matchStrategy";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface PathStrokeRaw {
  id: string;
  points: { x: number; y: number }[];
}

interface RobotPositionRaw {
  team_number: number;
  alliance: "red" | "blue";
  x: number;
  y: number;
  rotation: number;
  paths: PathStrokeRaw[];
}

interface MatchStrategyPlanRaw {
  match_key: string;
  event_key: string;
  auto: RobotPositionRaw[];
  teleop: RobotPositionRaw[];
  endgame: RobotPositionRaw[];
  notes: string;
  updated_at: string | null;
}

function toRobotPositionRaw(p: RobotPosition): RobotPositionRaw {
  return {
    team_number: p.teamNumber,
    alliance: p.alliance,
    x: p.x,
    y: p.y,
    rotation: p.rotation,
    paths: p.paths.map((s) => ({ id: s.id, points: s.points })),
  };
}

function toRobotPosition(raw: RobotPositionRaw): RobotPosition {
  return {
    teamNumber: raw.team_number,
    alliance: raw.alliance,
    x: raw.x,
    y: raw.y,
    rotation: raw.rotation,
    paths: (raw.paths ?? []).map((s): PathStroke => ({ id: s.id, points: s.points })),
  };
}

function toMatchStrategyPlan(raw: MatchStrategyPlanRaw): MatchStrategyPlan {
  return {
    matchKey: raw.match_key,
    eventKey: raw.event_key,
    auto: raw.auto.map(toRobotPosition),
    teleop: raw.teleop.map(toRobotPosition),
    endgame: raw.endgame.map(toRobotPosition),
    notes: raw.notes,
    updatedAt: raw.updated_at,
  };
}

export async function fetchMatchStrategyPlan(
  matchKey: string,
  eventKey: string,
): Promise<MatchStrategyPlan> {
  const params = new URLSearchParams({ event_key: eventKey });
  const response = await fetch(`${API_BASE}/api/match-strategy/${matchKey}?${params}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch match strategy plan: ${response.status}`);
  }
  return toMatchStrategyPlan(await response.json());
}

export async function saveMatchStrategyPlan(
  matchKey: string,
  eventKey: string,
  phases: { auto: RobotPosition[]; teleop: RobotPosition[]; endgame: RobotPosition[] },
  notes: string,
): Promise<MatchStrategyPlan> {
  const response = await fetch(`${API_BASE}/api/match-strategy/${matchKey}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event_key: eventKey,
      auto: phases.auto.map(toRobotPositionRaw),
      teleop: phases.teleop.map(toRobotPositionRaw),
      endgame: phases.endgame.map(toRobotPositionRaw),
      notes,
    }),
  });
  if (!response.ok) {
    throw new Error(`Failed to save match strategy plan: ${response.status}`);
  }
  return toMatchStrategyPlan(await response.json());
}

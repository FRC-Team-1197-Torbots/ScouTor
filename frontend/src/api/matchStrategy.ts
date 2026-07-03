import type { MatchStrategyPlan, RobotPosition } from "../types/matchStrategy";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

interface RobotPositionRaw {
  team_number: number;
  alliance: "red" | "blue";
  x: number;
  y: number;
  rotation: number;
}

interface MatchStrategyPlanRaw {
  match_key: string;
  event_key: string;
  robot_positions: RobotPositionRaw[];
  notes: string;
  updated_at: string | null;
}

function toRobotPositionRaw(p: RobotPosition): RobotPositionRaw {
  return { team_number: p.teamNumber, alliance: p.alliance, x: p.x, y: p.y, rotation: p.rotation };
}

function toMatchStrategyPlan(raw: MatchStrategyPlanRaw): MatchStrategyPlan {
  return {
    matchKey: raw.match_key,
    eventKey: raw.event_key,
    robotPositions: raw.robot_positions.map((p) => ({
      teamNumber: p.team_number,
      alliance: p.alliance,
      x: p.x,
      y: p.y,
      rotation: p.rotation,
    })),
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
  robotPositions: RobotPosition[],
  notes: string,
): Promise<MatchStrategyPlan> {
  const response = await fetch(`${API_BASE}/api/match-strategy/${matchKey}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event_key: eventKey,
      robot_positions: robotPositions.map(toRobotPositionRaw),
      notes,
    }),
  });
  if (!response.ok) {
    throw new Error(`Failed to save match strategy plan: ${response.status}`);
  }
  return toMatchStrategyPlan(await response.json());
}

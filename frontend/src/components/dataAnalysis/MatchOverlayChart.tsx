import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MatchScoutingOverlay, TeamMatchScore } from "../../types/matchOverlay";
import { AUTO_DURATION, ENDGAME_START, MATCH_DURATION } from "../../hooks/useMatchTimer";
import "./MatchOverlayChart.css";

interface MatchOverlayChartProps {
  overlay: MatchScoutingOverlay;
}

// Identity is two-level: alliance (color — the real categorical signal, since
// that's the actual structure of an FRC match) crossed with alliance position
// (dash pattern — a secondary encoding, since 3 lines share one hue). Both
// tokens are validated for CVD separation and contrast against --surface with
// the dataviz skill's palette checker (see index.css for the note).
const ALLIANCE_STROKE: Record<TeamMatchScore["alliance"], string> = {
  red: "var(--alliance-red-line)",
  blue: "var(--alliance-blue-line)",
};

const POSITION_DASH: Record<number, string> = {
  1: "0",
  2: "6 3",
  3: "2 2",
};

function dashForPosition(position: number): string {
  return POSITION_DASH[position] ?? "1 4"; // duplicate/unexpected position — still visibly distinct
}

export default function MatchOverlayChart({ overlay }: MatchOverlayChartProps) {
  if (overlay.teams.length === 0) {
    return (
      <p className="match-overlay-chart-empty">
        No scouted teams yet for this match.
      </p>
    );
  }

  return (
    <div className="match-overlay-chart">
      <ResponsiveContainer width="100%" height={360}>
        <ComposedChart margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, MATCH_DURATION]}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            stroke="var(--border)"
            label={{ value: "Match time (s)", position: "insideBottom", offset: -4, fill: "var(--muted)", fontSize: 12 }}
            allowDuplicatedCategory={false}
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            stroke="var(--border)"
            label={{ value: "Cumulative score", angle: -90, position: "insideLeft", fill: "var(--muted)", fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)" }}
            labelStyle={{ color: "var(--text)" }}
            labelFormatter={(t) => `t = ${t}s`}
            formatter={(value, name) => {
              const num = typeof value === "number" ? value.toFixed(1) : String(value);
              return [num, String(name)];
            }}
          />

          <ReferenceLine x={AUTO_DURATION} stroke="var(--dim)" strokeDasharray="3 3" />
          <ReferenceLine x={ENDGAME_START} stroke="var(--dim)" strokeDasharray="3 3" />

          {overlay.teams.map((team, i) => (
            <Line
              key={`${team.teamNumber}-${team.alliance}-${team.alliancePosition}-${i}`}
              data={team.points.map(([t, score]) => ({ t, score }))}
              dataKey="score"
              type="stepAfter"
              stroke={ALLIANCE_STROKE[team.alliance]}
              strokeWidth={2}
              strokeDasharray={dashForPosition(team.alliancePosition)}
              dot={false}
              isAnimationActive={false}
              name={`Team ${team.teamNumber}`}
            />
          ))}

          <Legend
            wrapperStyle={{ fontSize: 12, color: "var(--muted)" }}
            formatter={(value) => <span style={{ color: "var(--text)" }}>{value}</span>}
          />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="match-overlay-chart-key">
        Color = alliance (red / blue). Line style = alliance position — solid (1), dashed (2),
        dotted (3).
      </p>
    </div>
  );
}

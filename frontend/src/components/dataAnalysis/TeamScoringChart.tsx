import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TeamScoringTimeline } from "../../types/teamScoring";
import { AUTO_DURATION, ENDGAME_START, MATCH_DURATION } from "../../hooks/useMatchTimer";
import "./TeamScoringChart.css";

interface TeamScoringChartProps {
  timeline: TeamScoringTimeline;
}

// This chart is a single entity (one team) shown three ways — individual
// match traces, mean, and a ±1 stddev band — not distinct categories, so one
// hue does the job and no legend swatch is needed (the section heading
// already says what's plotted). Mirrors the --slate design token.
const DATA_HUE = "#6E8FAA";

interface BandPoint {
  t: number;
  lower: number;
  bandWidth: number;
  mean: number;
}

function buildBandData(timeline: TeamScoringTimeline): BandPoint[] {
  return timeline.timeGrid.map((t, i) => {
    const mean = timeline.meanScore[i];
    const stddev = timeline.stddevScore[i];
    return { t, lower: mean - stddev, bandWidth: stddev * 2, mean };
  });
}

export default function TeamScoringChart({ timeline }: TeamScoringChartProps) {
  if (timeline.matchCount === 0) {
    return (
      <p className="team-scoring-chart-empty">
        No scouted matches yet for this team at this event.
      </p>
    );
  }

  const bandData = buildBandData(timeline);

  return (
    <div className="team-scoring-chart">
      <ResponsiveContainer width="100%" height={360}>
        <ComposedChart data={bandData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            domain={[0, MATCH_DURATION]}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            stroke="var(--border)"
            label={{ value: "Match time (s)", position: "insideBottom", offset: -4, fill: "var(--muted)", fontSize: 12 }}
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
              return [num, name === "mean" ? "Mean" : String(name)];
            }}
          />

          <ReferenceLine x={AUTO_DURATION} stroke="var(--dim)" strokeDasharray="3 3" />
          <ReferenceLine x={ENDGAME_START} stroke="var(--dim)" strokeDasharray="3 3" />

          {/* ±1 stddev band: an invisible stacked base ("lower") plus the
              visible band width stacked on top of it, the standard Recharts
              technique for rendering a band rather than a filled-to-zero area. */}
          <Area
            dataKey="lower"
            stackId="band"
            stroke="none"
            fill="transparent"
            isAnimationActive={false}
            legendType="none"
          />
          <Area
            dataKey="bandWidth"
            stackId="band"
            stroke="none"
            fill={DATA_HUE}
            fillOpacity={0.1}
            isAnimationActive={false}
            legendType="none"
            name="±1σ"
          />

          {timeline.matches.map((match) => (
            <Line
              key={match.matchNumber}
              data={match.points.map(([t, score]) => ({ t, score }))}
              dataKey="score"
              type="stepAfter"
              stroke={DATA_HUE}
              strokeOpacity={0.3}
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
              name={`Match ${match.matchNumber}`}
            />
          ))}

          <Line
            dataKey="mean"
            type="stepAfter"
            stroke={DATA_HUE}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            name="mean"
          />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="team-scoring-chart-key">
        Faint lines: individual matches ({timeline.matchCount}). Bold line: mean. Shaded band: ±1
        standard deviation.
      </p>
    </div>
  );
}

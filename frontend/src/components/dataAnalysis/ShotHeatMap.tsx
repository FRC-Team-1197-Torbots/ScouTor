import type { ShotLocation } from "../../types/shotLocations";
import FieldDiagram2026, { FIELD_ASPECT_RATIO } from "../scouting/games/2026/FieldDiagram2026";
import "./ShotHeatMap.css";

interface ShotHeatMapProps {
  locations: ShotLocation[];
}

// Sparse point data (typically a handful to a few dozen shots per team, not
// enough samples to honestly support a smoothed density surface) — per the
// dataviz skill's form guidance, semi-transparent scaled dots are the more
// honest form here than a fabricated KDE/binned heat surface: overlapping
// dots at a shooting spot build up their own "hot" look from real samples,
// rather than implying more data than exists.
//
// Single sequential hue (amber — distinct from the red/blue alliance colors
// already meaningful elsewhere in this app), opacity + radius both scaling
// with ball count relative to the team's own max, so a lone big shot and a
// cluster of small ones are both readable.
const DOT_HUE = "var(--amber)";
const MIN_RADIUS = 2;
const MAX_RADIUS = 4.5;
const MIN_OPACITY = 0.25;
const MAX_OPACITY = 0.75;

export default function ShotHeatMap({ locations }: ShotHeatMapProps) {
  if (locations.length === 0) {
    return <p className="shot-heat-map-empty">No fraction-based fuel shots recorded yet for this team.</p>;
  }

  const fullViewBoxWidth = FIELD_ASPECT_RATIO * 100;
  const viewBoxHeight = 100;
  const maxBalls = Math.max(1, ...locations.map((l) => l.balls));

  return (
    <div className="shot-heat-map">
      <svg
        className="shot-heat-map-surface"
        style={{ aspectRatio: FIELD_ASPECT_RATIO }}
        viewBox={`0 0 ${fullViewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <FieldDiagram2026 />

        {locations.map((loc, i) => {
          const weight = loc.balls > 0 ? loc.balls / maxBalls : 0.15;
          const radius = MIN_RADIUS + weight * (MAX_RADIUS - MIN_RADIUS);
          const opacity = MIN_OPACITY + weight * (MAX_OPACITY - MIN_OPACITY);
          return (
            <circle
              key={i}
              className="shot-heat-map-dot"
              cx={loc.x * fullViewBoxWidth}
              cy={loc.y * viewBoxHeight}
              r={radius}
              style={{ fill: DOT_HUE, fillOpacity: opacity }}
            >
              <title>{`Match ${loc.matchNumber}: ${(loc.fraction * 100).toFixed(0)}% of hopper (${loc.balls} balls)`}</title>
            </circle>
          );
        })}

        {/* Driver-station orientation labels — a generic spatial aid (red
            alliance = left half, blue = right, per ALLIANCE_CROP/ADR-0009),
            not a scored mark, so it's muted text, not the dot hue. */}
        <text x={2} y={6} className="shot-heat-map-ds-label shot-heat-map-ds-label--red">
          Red Driver Station
        </text>
        <text
          x={fullViewBoxWidth - 2}
          y={6}
          textAnchor="end"
          className="shot-heat-map-ds-label shot-heat-map-ds-label--blue"
        >
          Blue Driver Station
        </text>
      </svg>
      <p className="shot-heat-map-key">
        Each dot is one recorded shot; darker/larger = more balls that shot. Hover a dot for match
        detail.
      </p>
    </div>
  );
}

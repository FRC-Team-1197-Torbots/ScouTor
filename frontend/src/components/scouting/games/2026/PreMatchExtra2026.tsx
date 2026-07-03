import { useEffect } from "react";
import type { Alliance } from "../../../../types/scouting";
import gameConfig from "../../../../config/games/2026.json";
import FieldMap from "../../FieldMap";
import FieldDiagram2026, {
  ALLIANCE_CROP,
  FIELD_ASPECT_RATIO,
  FIELD_WIDTH_INCHES,
  FIELD_HEIGHT_INCHES,
  ROBOT_FOOTPRINT_INCHES,
} from "./FieldDiagram2026";
import type { Auto2026 } from "./types";
import "../../Phase.css";

const { auto: config } = gameConfig;

interface PreMatchExtraProps {
  data: Auto2026;
  alliance: Alliance;
  onChange: (data: Auto2026) => void;
}

// Season-specific fields captured on the Pre-Match tab (known before the
// match starts) but that belong to the Auto2026 payload — currently just
// starting position. Kept separate from PhaseAuto so PreMatch.tsx itself
// stays capability-generic per ADR-0003.
// Robot footprint, expressed as a fraction of the full field's width/height
// so FieldMap can size the marker without knowing about real-world units.
const ROBOT_MARKER_SIZE = {
  width: ROBOT_FOOTPRINT_INCHES / FIELD_WIDTH_INCHES,
  height: ROBOT_FOOTPRINT_INCHES / FIELD_HEIGHT_INCHES,
};

export default function PreMatchExtra2026({ data, alliance, onChange }: PreMatchExtraProps) {
  const crop = ALLIANCE_CROP[alliance];

  // A robot can only start on its own alliance's half, so a starting
  // position left over from before an alliance switch no longer means
  // anything — clear it rather than silently keep it in the submitted
  // record with a marker the scout can no longer even see (it'd fall
  // outside the now-cropped view).
  useEffect(() => {
    const pos = data.startingPosition;
    if (pos && (pos.x < crop.xStart || pos.x > crop.xEnd)) {
      onChange({ ...data, startingPosition: null });
    }
    // Only react to an alliance flip, not to every data/onChange identity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alliance]);

  return (
    <div className="phase-section">
      <FieldMap
        label={config.startingPosition.label}
        value={data.startingPosition}
        onChange={(pos) => onChange({ ...data, startingPosition: pos })}
        aspectRatio={FIELD_ASPECT_RATIO}
        crop={crop}
        markerColor={alliance === "red" ? "var(--alliance-red)" : "var(--alliance-blue)"}
        markerSize={ROBOT_MARKER_SIZE}
      >
        <FieldDiagram2026 />
      </FieldMap>
      <p className="phase-hint">{config.startingPosition.hint}</p>
    </div>
  );
}

import gameConfig from "../../../../config/games/2026.json";
import FieldMap from "../../FieldMap";
import FieldDiagram2026, { FIELD_ASPECT_RATIO } from "./FieldDiagram2026";
import type { Auto2026 } from "./types";
import "../../Phase.css";

const { auto: config } = gameConfig;

interface PreMatchExtraProps {
  data: Auto2026;
  onChange: (data: Auto2026) => void;
}

// Season-specific fields captured on the Pre-Match tab (known before the
// match starts) but that belong to the Auto2026 payload — currently just
// starting position. Kept separate from PhaseAuto so PreMatch.tsx itself
// stays capability-generic per ADR-0003.
export default function PreMatchExtra2026({ data, onChange }: PreMatchExtraProps) {
  return (
    <div className="phase-section">
      <FieldMap
        label={config.startingPosition.label}
        value={data.startingPosition}
        onChange={(pos) => onChange({ ...data, startingPosition: pos })}
        aspectRatio={FIELD_ASPECT_RATIO}
      >
        <FieldDiagram2026 />
      </FieldMap>
      <p className="phase-hint">{config.startingPosition.hint}</p>
    </div>
  );
}

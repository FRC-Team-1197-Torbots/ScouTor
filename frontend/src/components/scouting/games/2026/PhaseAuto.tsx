import gameConfig from "../../../../config/games/2026.json";
import Counter from "../../Counter";
import FieldMap from "../../FieldMap";
import FieldDiagram2026 from "./FieldDiagram2026";
import type { Auto2026 } from "./types";
import "../../Phase.css";

const { auto: config } = gameConfig;

type EventLogger = (type: string, value?: number | string) => void;

interface PhaseAutoProps {
  data: Auto2026;
  onChange: (data: Auto2026) => void;
  onLog?: EventLogger;
}

export default function PhaseAuto({ data, onChange, onLog }: PhaseAutoProps) {
  const set = <K extends keyof Auto2026>(key: K, value: Auto2026[K]) =>
    onChange({ ...data, [key]: value });

  return (
    <div className="phase">
      <p className="phase-duration">{config.durationHint}</p>

      <div className="phase-section">
        <FieldMap
          label={config.startingPosition.label}
          value={data.startingPosition}
          onChange={(pos) => set("startingPosition", pos)}
        >
          <FieldDiagram2026 />
        </FieldMap>
        <p className="phase-hint">{config.startingPosition.hint}</p>
      </div>

      <div className="phase-section">
        <button
          type="button"
          className={`toggle-btn ${data.mobility ? "active" : ""}`}
          onClick={() => {
            set("mobility", !data.mobility);
            onLog?.("mobility", data.mobility ? "off" : "on");
          }}
        >
          {data.mobility ? config.mobility.onLabel : config.mobility.offLabel}
        </button>
      </div>

      <div className="phase-section">
        <Counter
          label={config.fuel.label}
          value={data.fuelScored}
          onChange={(v) => set("fuelScored", v)}
          onLog={(delta) => onLog?.("fuel", delta)}
        />
        <p className="phase-hint">{config.fuel.hint}</p>
      </div>

      <div className="phase-section">
        <button
          type="button"
          className={`toggle-btn ${data.level1Climb ? "active" : ""}`}
          onClick={() => {
            set("level1Climb", !data.level1Climb);
            onLog?.("level1_climb", data.level1Climb ? "off" : "on");
          }}
        >
          {data.level1Climb ? config.level1Climb.onLabel : config.level1Climb.offLabel}
        </button>
        <p className="phase-hint">{config.level1Climb.hint}</p>
      </div>
    </div>
  );
}

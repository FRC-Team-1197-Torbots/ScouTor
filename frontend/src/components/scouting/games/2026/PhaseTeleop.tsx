import gameConfig from "../../../../config/games/2026.json";
import Counter from "../../Counter";
import type { Teleop2026 } from "./types";
import "../../Phase.css";

const { teleop: config } = gameConfig;

type EventLogger = (type: string, value?: number | string) => void;

interface PhaseTeleopProps {
  data: Teleop2026;
  onChange: (data: Teleop2026) => void;
  onLog?: EventLogger;
}

export default function PhaseTeleop({ data, onChange, onLog }: PhaseTeleopProps) {
  const set = <K extends keyof Teleop2026>(key: K, value: Teleop2026[K]) =>
    onChange({ ...data, [key]: value });

  return (
    <div className="phase">
      <p className="phase-duration">{config.durationHint}</p>

      <div className="phase-section">
        <Counter
          label={config.fuel.label}
          value={data.fuelScored}
          onChange={(v) => set("fuelScored", v)}
          onLog={(delta) => onLog?.("fuel", delta)}
        />
        <p className="phase-hint">{config.fuel.hint}</p>
      </div>

      <div className="phase-section phase-section--row">
        <button
          type="button"
          className={`toggle-btn ${data.playedDefense ? "active" : ""}`}
          onClick={() => {
            set("playedDefense", !data.playedDefense);
            onLog?.("defense", data.playedDefense ? "off" : "on");
          }}
        >
          {data.playedDefense ? config.defense.onLabel : config.defense.offLabel}
        </button>

        <button
          type="button"
          className={`toggle-btn toggle-btn--danger ${data.wasDisabled ? "active" : ""}`}
          onClick={() => {
            set("wasDisabled", !data.wasDisabled);
            onLog?.("disabled", data.wasDisabled ? "off" : "on");
          }}
        >
          {data.wasDisabled ? config.disabled.onLabel : config.disabled.offLabel}
        </button>
      </div>
    </div>
  );
}

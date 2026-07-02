import type { Teleop2026 } from "../../types/scouting";
import Counter from "./Counter";
import "./Phase.css";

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
      <p className="phase-duration">2 min 20 sec — hub alternates active by alliance</p>

      <div className="phase-section">
        <Counter
          label="Fuel Scored in Hub"
          value={data.fuelScored}
          onChange={(v) => set("fuelScored", v)}
          onLog={(delta) => onLog?.("fuel", delta)}
        />
        <p className="phase-hint">1 pt each when hub is active</p>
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
          {data.playedDefense ? "Played Defense" : "No Defense"}
        </button>

        <button
          type="button"
          className={`toggle-btn toggle-btn--danger ${data.wasDisabled ? "active" : ""}`}
          onClick={() => {
            set("wasDisabled", !data.wasDisabled);
            onLog?.("disabled", data.wasDisabled ? "off" : "on");
          }}
        >
          {data.wasDisabled ? "Was Disabled" : "Not Disabled"}
        </button>
      </div>
    </div>
  );
}

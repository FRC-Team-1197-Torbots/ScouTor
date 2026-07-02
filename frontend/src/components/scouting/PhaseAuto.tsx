import type { Auto2026 } from "../../types/scouting";
import Counter from "./Counter";
import "./Phase.css";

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
      <p className="phase-duration">20 seconds — robots operate autonomously</p>

      <div className="phase-section">
        <button
          type="button"
          className={`toggle-btn ${data.mobility ? "active" : ""}`}
          onClick={() => {
            set("mobility", !data.mobility);
            onLog?.("mobility", data.mobility ? "off" : "on");
          }}
        >
          {data.mobility ? "Left Starting Zone" : "Did Not Leave"}
        </button>
      </div>

      <div className="phase-section">
        <Counter
          label="Fuel Scored in Hub"
          value={data.fuelScored}
          onChange={(v) => set("fuelScored", v)}
          onLog={(delta) => onLog?.("fuel", delta)}
        />
        <p className="phase-hint">1 pt each</p>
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
          {data.level1Climb ? "Level 1 Climb (15 pts)" : "No Auto Climb"}
        </button>
        <p className="phase-hint">Max 2 robots per alliance</p>
      </div>
    </div>
  );
}

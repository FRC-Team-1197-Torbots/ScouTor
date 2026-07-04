import gameConfig from "../../../../config/games/2026.json";
import FuelShotInput from "../../FuelShotInput";
import type { Alliance, FuelShotValue } from "../../../../types/scouting";
import type { FuelInputMode } from "../../../../utils/fuelInputMode";
import type { Auto2026 } from "./types";
import "../../Phase.css";

const { auto: config } = gameConfig;

type EventLogger = (type: string, value?: number | string | FuelShotValue) => void;

interface PhaseAutoProps {
  data: Auto2026;
  onChange: (data: Auto2026) => void;
  onLog?: EventLogger;
  alliance: Alliance;
  hopperCapacity: number | null;
  fuelInputMode: FuelInputMode;
  onToggleFuelInputMode: () => void;
}

export default function PhaseAuto({
  data,
  onChange,
  onLog,
  alliance,
  hopperCapacity,
  fuelInputMode,
  onToggleFuelInputMode,
}: PhaseAutoProps) {
  const set = <K extends keyof Auto2026>(key: K, value: Auto2026[K]) =>
    onChange({ ...data, [key]: value });

  return (
    <div className="phase">
      <p className="phase-duration">{config.durationHint}</p>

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
        <FuelShotInput
          label={config.fuel.label}
          value={data.fuelScored}
          onChange={(v) => set("fuelScored", v)}
          onLog={onLog}
          alliance={alliance}
          hopperCapacity={hopperCapacity}
          fuelInputMode={fuelInputMode}
          onToggleFuelInputMode={onToggleFuelInputMode}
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

import gameConfig from "../../../../config/games/2026.json";
import type { ClimbResult, Endgame2026 } from "./types";
import "../../Phase.css";
import "../../PhaseEndgame.css";

const { endgame: config } = gameConfig;
const CLIMB_OPTIONS = config.climbOptions as { value: ClimbResult; label: string; points: number }[];

type EventLogger = (type: string, value?: number | string) => void;

interface PhaseEndgameProps {
  data: Endgame2026;
  onChange: (data: Endgame2026) => void;
  onLog?: EventLogger;
}

export default function PhaseEndgame({ data, onChange, onLog }: PhaseEndgameProps) {
  return (
    <div className="phase">
      <p className="phase-duration">{config.durationHint}</p>

      <div className="phase-section">
        <div className="climb-grid">
          {CLIMB_OPTIONS.map(({ value, label, points }) => (
            <button
              key={value}
              type="button"
              className={`climb-btn ${data.climbResult === value ? "active" : ""}`}
              onClick={() => {
                onChange({ climbResult: value });
                onLog?.("climb", value);
              }}
            >
              <span className="climb-label">{label}</span>
              <span className="climb-pts">{points} pts</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

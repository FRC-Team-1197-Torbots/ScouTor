import type { ClimbResult, Endgame2026 } from "../../types/scouting";
import "./Phase.css";
import "./PhaseEndgame.css";

const CLIMB_OPTIONS: { value: ClimbResult; label: string; pts: string }[] = [
  { value: "none", label: "No Climb", pts: "0 pts" },
  { value: "level2", label: "Level 2 Climb", pts: "20 pts" },
  { value: "level3", label: "Level 3 Climb", pts: "30 pts" },
  { value: "failed", label: "Attempted / Failed", pts: "0 pts" },
];

type EventLogger = (type: string, value?: number | string) => void;

interface PhaseEndgameProps {
  data: Endgame2026;
  onChange: (data: Endgame2026) => void;
  onLog?: EventLogger;
}

export default function PhaseEndgame({ data, onChange, onLog }: PhaseEndgameProps) {
  return (
    <div className="phase">
      <p className="phase-duration">Last ~30 sec — robots attempt tower climb</p>

      <div className="phase-section">
        <div className="climb-grid">
          {CLIMB_OPTIONS.map(({ value, label, pts }) => (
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
              <span className="climb-pts">{pts}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

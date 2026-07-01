import type { Alliance, AlliancePosition } from "../../types/scouting";
import AllianceToggle from "./AllianceToggle";
import "./PreMatch.css";

interface PreMatchProps {
  matchNumber: number;
  teamNumber: number;
  alliance: Alliance;
  alliancePosition: AlliancePosition;
  scoutName: string;
  onChange: (field: string, value: unknown) => void;
}

export default function PreMatch({
  matchNumber,
  teamNumber,
  alliance,
  alliancePosition,
  scoutName,
  onChange,
}: PreMatchProps) {
  return (
    <div className="prematch">
      <div className="field-row">
        <label className="field-label">
          Match #
          <input
            className="field-input"
            type="number"
            min={1}
            value={matchNumber || ""}
            onChange={(e) => onChange("matchNumber", parseInt(e.target.value) || 0)}
            inputMode="numeric"
            placeholder="1"
          />
        </label>

        <label className="field-label">
          Team #
          <input
            className="field-input"
            type="number"
            min={1}
            value={teamNumber || ""}
            onChange={(e) => onChange("teamNumber", parseInt(e.target.value) || 0)}
            inputMode="numeric"
            placeholder="1234"
          />
        </label>
      </div>

      <AllianceToggle value={alliance} onChange={(v) => onChange("alliance", v)} />

      <div className="field-group">
        <span className="field-label-text">Alliance Position</span>
        <div className="position-buttons">
          {([1, 2, 3] as AlliancePosition[]).map((pos) => (
            <button
              key={pos}
              type="button"
              className={`position-btn ${alliancePosition === pos ? "active" : ""}`}
              onClick={() => onChange("alliancePosition", pos)}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      <label className="field-label">
        Scout Name
        <input
          className="field-input"
          type="text"
          value={scoutName}
          onChange={(e) => onChange("scoutName", e.target.value)}
          placeholder="Your name"
          autoComplete="name"
        />
      </label>
    </div>
  );
}

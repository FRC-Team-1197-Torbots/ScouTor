import { useId } from "react";
import type { FRCTeam } from "../../types/team";
import type { Alliance } from "../../types/scouting";
import "./TeamSelector.css";

interface TeamSelectorProps {
  teams: FRCTeam[];
  loading: boolean;
  value: number;
  alliance: Alliance;
  onChange: (teamNumber: number) => void;
}

export default function TeamSelector({ teams, loading, value, alliance, onChange }: TeamSelectorProps) {
  const selectId = useId();

  return (
    <div className={`team-selector team-selector--${alliance}`}>
      <label className="field-label" htmlFor={selectId}>
        Team #
      </label>
      <select
        id={selectId}
        className="field-input team-selector-input"
        value={value || ""}
        disabled={loading}
        onChange={(e) => onChange(parseInt(e.target.value))}
      >
        <option value="" disabled>
          {loading ? "Loading teams…" : "Select a team"}
        </option>
        {teams.map((team) => (
          <option key={team.key} value={team.teamNumber}>
            {team.teamNumber}
            {team.nickname ? ` — ${team.nickname}` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

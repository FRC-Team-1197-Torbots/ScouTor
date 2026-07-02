import { useId, useRef, useState } from "react";
import type { FRCTeam } from "../../types/team";
import "./TeamSelector.css";

interface TeamSelectorProps {
  teams: FRCTeam[];
  loading: boolean;
  value: number;
  onChange: (teamNumber: number) => void;
}

export default function TeamSelector({ teams, loading, value, onChange }: TeamSelectorProps) {
  const inputId = useId();
  const [query, setQuery] = useState(value ? String(value) : "");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = query.trim()
    ? teams.filter(
        (t) =>
          String(t.teamNumber).includes(query.trim()) ||
          t.nickname?.toLowerCase().includes(query.trim().toLowerCase())
      )
    : teams;

  function select(team: FRCTeam) {
    onChange(team.teamNumber);
    setQuery(String(team.teamNumber));
    setOpen(false);
  }

  function handleBlur(e: React.FocusEvent) {
    if (!containerRef.current?.contains(e.relatedTarget as Node)) {
      setOpen(false);
      // Restore display to selected value if user typed something invalid
      if (value) setQuery(String(value));
    }
  }

  const selectedTeam = teams.find((t) => t.teamNumber === value);

  return (
    <div className="team-selector" ref={containerRef} onBlur={handleBlur}>
      <label className="field-label" htmlFor={inputId}>
        Team #
      </label>
      <div className="team-selector-input-wrap">
        <input
          id={inputId}
          className="field-input"
          type="text"
          inputMode="numeric"
          placeholder={loading ? "Loading teams…" : "Search team # or name"}
          value={query}
          disabled={loading}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            // If typed value is a valid number not in list, still allow it
            const n = parseInt(e.target.value);
            if (!isNaN(n) && n > 0) onChange(n);
          }}
          onFocus={() => setOpen(true)}
          autoComplete="off"
        />
        {selectedTeam?.nickname && (
          <span className="team-selector-nickname">{selectedTeam.nickname}</span>
        )}
      </div>

      {open && filtered.length > 0 && (
        <ul className="team-selector-dropdown" role="listbox">
          {filtered.slice(0, 20).map((team) => (
            <li
              key={team.key}
              className={`team-selector-option ${team.teamNumber === value ? "selected" : ""}`}
              role="option"
              aria-selected={team.teamNumber === value}
              onMouseDown={(e) => {
                e.preventDefault(); // prevent blur before click registers
                select(team);
              }}
            >
              <span className="team-option-number">{team.teamNumber}</span>
              {team.nickname && (
                <span className="team-option-name">{team.nickname}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

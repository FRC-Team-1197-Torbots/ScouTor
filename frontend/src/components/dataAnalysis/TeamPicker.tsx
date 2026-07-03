import { useState } from "react";
import { useEventTeams } from "../../hooks/useEventTeams";
import "./TeamPicker.css";

interface TeamPickerProps {
  year: number;
  eventKey: string;
  selectedTeamNumber: number | null;
  onSelect: (teamNumber: number) => void;
}

export default function TeamPicker({ year, eventKey, selectedTeamNumber, onSelect }: TeamPickerProps) {
  const { teams, loading, error } = useEventTeams(year, eventKey);
  const [query, setQuery] = useState("");

  const filtered = teams.filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.teamNumber).includes(q) || (t.nickname?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="team-picker">
      <input
        type="text"
        className="team-picker-search"
        placeholder="Search team number or name…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {loading && <p className="team-picker-status">Loading roster…</p>}
      {error && <p className="team-picker-status team-picker-status--error">{error}</p>}
      {!loading && !error && (
        <ul className="team-picker-list">
          {filtered.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                className={`team-picker-item ${selectedTeamNumber === t.teamNumber ? "active" : ""}`}
                onClick={() => onSelect(t.teamNumber)}
              >
                <span className="team-picker-number">{t.teamNumber}</span>
                {t.nickname && <span className="team-picker-nickname">{t.nickname}</span>}
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="team-picker-status">No teams match.</li>}
        </ul>
      )}
    </div>
  );
}

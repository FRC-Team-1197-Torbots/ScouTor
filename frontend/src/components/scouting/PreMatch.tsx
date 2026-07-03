import type { Alliance, AlliancePosition } from "../../types/scouting";
import { useEvent } from "../../store/EventContext";
import { useEventTeams } from "../../hooks/useEventTeams";
import AllianceToggle from "./AllianceToggle";
import TeamSelector from "./TeamSelector";
import "./PreMatch.css";

interface PreMatchProps {
  matchNumber: number;
  teamNumber: number;
  alliance: Alliance;
  alliancePosition: AlliancePosition;
  scoutName: string;
  // Team numbers scheduled for this match (both alliances), from TBA. Empty
  // when the schedule isn't known yet (or TBA is unreachable) — the picker
  // falls back to the full event roster rather than blocking data entry.
  scheduledTeamNumbers: number[];
  onChange: (field: string, value: unknown) => void;
}

export default function PreMatch({
  matchNumber,
  teamNumber,
  alliance,
  alliancePosition,
  scoutName,
  scheduledTeamNumbers,
  onChange,
}: PreMatchProps) {
  const { selectedEvent } = useEvent();
  const { teams, loading } = useEventTeams(
    selectedEvent?.year ?? null,
    selectedEvent?.key ?? null
  );

  const matchTeams =
    scheduledTeamNumbers.length > 0
      ? teams.filter((t) => scheduledTeamNumbers.includes(t.teamNumber))
      : teams;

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

        {selectedEvent ? (
          <TeamSelector
            teams={matchTeams}
            loading={loading}
            value={teamNumber}
            onChange={(n) => onChange("teamNumber", n)}
          />
        ) : (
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
        )}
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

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
  // Per-alliance rosters for this match, in driver-station order, from TBA.
  // Null when the schedule isn't known yet (or TBA is unreachable) — the
  // picker falls back to the full event roster rather than blocking entry.
  scheduledAlliances: { red: number[]; blue: number[] } | null;
  onChange: (field: string, value: unknown) => void;
}

export default function PreMatch({
  matchNumber,
  teamNumber,
  alliance,
  alliancePosition,
  scoutName,
  scheduledAlliances,
  onChange,
}: PreMatchProps) {
  const { selectedEvent } = useEvent();
  const { teams, loading } = useEventTeams(
    selectedEvent?.year ?? null,
    selectedEvent?.key ?? null
  );

  const allianceRoster = scheduledAlliances ? scheduledAlliances[alliance] : [];
  const matchTeams =
    allianceRoster.length > 0
      ? teams.filter((t) => allianceRoster.includes(t.teamNumber))
      : teams;

  function handleAllianceChange(next: Alliance) {
    onChange("alliance", next);
    // The previously picked team may not even be on the new alliance —
    // clear it rather than leave a mismatched team/alliance pair. Only do
    // this once we actually know the roster; otherwise we'd wipe out a
    // scout's manual entry just because TBA hasn't responded yet.
    if (scheduledAlliances && teamNumber && !scheduledAlliances[next].includes(teamNumber)) {
      onChange("teamNumber", 0);
    }
  }

  function handleTeamChange(n: number) {
    onChange("teamNumber", n);
    const idx = allianceRoster.indexOf(n);
    if (idx !== -1) onChange("alliancePosition", (idx + 1) as AlliancePosition);
  }

  return (
    <div className="prematch">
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

      <AllianceToggle value={alliance} onChange={handleAllianceChange} />

      {selectedEvent ? (
        <TeamSelector
          teams={matchTeams}
          loading={loading}
          value={teamNumber}
          alliance={alliance}
          onChange={handleTeamChange}
        />
      ) : (
        <label className={`field-label team-selector--${alliance}`}>
          Team #
          <input
            className="field-input team-selector-input"
            type="number"
            min={1}
            value={teamNumber || ""}
            onChange={(e) => onChange("teamNumber", parseInt(e.target.value) || 0)}
            inputMode="numeric"
            placeholder="1234"
          />
        </label>
      )}

      <div className="field-group">
        <span className="field-label-text">Alliance Position</span>
        <div className={`position-buttons position-buttons--${alliance}`}>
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

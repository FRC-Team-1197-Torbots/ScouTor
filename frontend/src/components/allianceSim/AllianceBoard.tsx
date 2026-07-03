import type { AllianceSlot, RankingEntry } from "../../types/allianceSim";
import "./AllianceBoard.css";

interface AllianceBoardProps {
  alliances: AllianceSlot[];
  rankings: RankingEntry[];
  onSetCaptain: (seed: number, team: number) => void;
  onAddPick: (seed: number, team: number) => void;
  onRemovePick: (seed: number, team: number) => void;
  onReplacePick: (seed: number, oldTeam: number, newTeam: number) => void;
}

const ADD_PICK_PLACEHOLDER = "__add__";

export default function AllianceBoard({
  alliances,
  rankings,
  onSetCaptain,
  onAddPick,
  onRemovePick,
  onReplacePick,
}: AllianceBoardProps) {
  if (alliances.length === 0) {
    return <p className="alliance-board-empty">No alliances yet — generate a scenario.</p>;
  }

  const assigned = new Set(alliances.flatMap((slot) => [slot.captain, ...slot.picks]));
  const available = rankings.filter((r) => !assigned.has(r.teamNumber));
  // Any team can become a captain here — reassigning one always swaps with
  // whatever it displaces (see useAllianceSim's setCaptain), so every team
  // is a valid option regardless of its current slot.
  const allTeamsSorted = [...rankings].sort((a, b) => a.teamNumber - b.teamNumber);

  return (
    <div className="alliance-board">
      {alliances.map((slot) => {
        // Options for replacing a given pick must include that pick's own
        // team (so it shows as the current selection) plus every currently
        // unassigned team.
        const optionsFor = (currentTeam: number) => {
          const options = [...available];
          if (!options.some((r) => r.teamNumber === currentTeam)) {
            const current = rankings.find((r) => r.teamNumber === currentTeam);
            if (current) options.unshift(current);
          }
          return options.sort((a, b) => a.teamNumber - b.teamNumber);
        };

        return (
          <div key={slot.seed} className="alliance-card">
            <div className="alliance-card-header">
              <span className="alliance-card-seed">Seed {slot.seed}</span>
              <select
                className="alliance-captain-select"
                value={slot.captain}
                onChange={(e) => onSetCaptain(slot.seed, Number(e.target.value))}
                aria-label={`Captain for seed ${slot.seed}`}
              >
                {allTeamsSorted.map((r) => (
                  <option key={r.teamNumber} value={r.teamNumber}>
                    Captain {r.teamNumber}
                  </option>
                ))}
              </select>
            </div>

            <div className="alliance-card-picks">
              {slot.picks.map((team) => (
                <div key={team} className="alliance-pick-row">
                  <select
                    className="alliance-pick-select"
                    value={team}
                    onChange={(e) => onReplacePick(slot.seed, team, Number(e.target.value))}
                    aria-label={`Pick for seed ${slot.seed}`}
                  >
                    {optionsFor(team).map((r) => (
                      <option key={r.teamNumber} value={r.teamNumber}>
                        Team {r.teamNumber}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="alliance-pick-remove"
                    onClick={() => onRemovePick(slot.seed, team)}
                    aria-label={`Remove team ${team} from seed ${slot.seed}`}
                  >
                    ✕
                  </button>
                </div>
              ))}
              {slot.picks.length === 0 && <span className="alliance-pick-empty">No picks yet</span>}

              {available.length > 0 && (
                <select
                  className="alliance-pick-select alliance-pick-add"
                  value={ADD_PICK_PLACEHOLDER}
                  onChange={(e) => {
                    if (e.target.value === ADD_PICK_PLACEHOLDER) return;
                    onAddPick(slot.seed, Number(e.target.value));
                  }}
                  aria-label={`Add a pick to seed ${slot.seed}`}
                >
                  <option value={ADD_PICK_PLACEHOLDER}>+ Add a pick…</option>
                  {available
                    .slice()
                    .sort((a, b) => a.teamNumber - b.teamNumber)
                    .map((r) => (
                      <option key={r.teamNumber} value={r.teamNumber}>
                        Team {r.teamNumber}
                      </option>
                    ))}
                </select>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

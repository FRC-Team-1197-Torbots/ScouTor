import { useState } from "react";
import type { AllianceSlot } from "../../types/allianceSim";
import "./AllianceBoard.css";

interface AllianceBoardProps {
  alliances: AllianceSlot[];
  onReassign: (team: number, fromSeed: number, toSeed: number) => void;
}

export default function AllianceBoard({ alliances, onReassign }: AllianceBoardProps) {
  const [pickedUp, setPickedUp] = useState<{ team: number; fromSeed: number } | null>(null);

  function handlePickClick(team: number, seed: number) {
    if (pickedUp?.team === team) {
      setPickedUp(null);
      return;
    }
    setPickedUp({ team, fromSeed: seed });
  }

  function handleSlotClick(toSeed: number) {
    if (!pickedUp) return;
    if (pickedUp.fromSeed !== toSeed) {
      onReassign(pickedUp.team, pickedUp.fromSeed, toSeed);
    }
    setPickedUp(null);
  }

  if (alliances.length === 0) {
    return <p className="alliance-board-empty">No alliances yet — generate a scenario.</p>;
  }

  return (
    <div className="alliance-board">
      {alliances.map((slot) => (
        <div
          key={slot.seed}
          className={`alliance-card ${pickedUp ? "alliance-card--droppable" : ""}`}
          onClick={() => handleSlotClick(slot.seed)}
        >
          <div className="alliance-card-header">
            <span className="alliance-card-seed">Seed {slot.seed}</span>
            <span className="alliance-card-captain">Captain {slot.captain}</span>
          </div>
          <div className="alliance-card-picks">
            {slot.picks.map((team) => (
              <button
                key={team}
                type="button"
                className={`alliance-pick ${pickedUp?.team === team ? "alliance-pick--picked-up" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePickClick(team, slot.seed);
                }}
              >
                {team}
              </button>
            ))}
            {slot.picks.length === 0 && <span className="alliance-pick-empty">No picks yet</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

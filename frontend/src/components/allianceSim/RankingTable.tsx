import type { RankingEntry } from "../../types/allianceSim";
import "./RankingTable.css";

interface RankingTableProps {
  rankings: RankingEntry[];
  onMove: (teamNumber: number, direction: "up" | "down") => void;
}

// Flag rows where our scouted average diverges sharply from Statbotics EPA —
// a data-quality signal per the CLAUDE.md Statbotics integration principle.
const DIVERGENCE_THRESHOLD = 0.35;

function isDivergent(entry: RankingEntry): boolean {
  if (entry.scoutedAvgPoints === null) return false;
  if (entry.epaTotalPoints === 0) return false;
  const relativeDiff =
    Math.abs(entry.scoutedAvgPoints - entry.epaTotalPoints) / entry.epaTotalPoints;
  return relativeDiff >= DIVERGENCE_THRESHOLD;
}

export default function RankingTable({ rankings, onMove }: RankingTableProps) {
  return (
    <div className="ranking-table-wrap">
      <table className="ranking-table">
        <thead>
          <tr>
            <th></th>
            <th>Rank</th>
            <th>Team</th>
            <th>Composite</th>
            <th>EPA</th>
            <th>Scouted Avg</th>
            <th>TBA Rank</th>
            <th>Projected Rank</th>
            <th>TBA Win %</th>
            <th>Projected Final RP</th>
          </tr>
        </thead>
        <tbody>
          {rankings.map((entry, index) => (
            <tr key={entry.teamNumber} className={isDivergent(entry) ? "divergent" : undefined}>
              <td className="ranking-table-move">
                <button
                  type="button"
                  className="ranking-table-move-btn"
                  onClick={() => onMove(entry.teamNumber, "up")}
                  disabled={index === 0}
                  aria-label={`Move team ${entry.teamNumber} up`}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="ranking-table-move-btn"
                  onClick={() => onMove(entry.teamNumber, "down")}
                  disabled={index === rankings.length - 1}
                  aria-label={`Move team ${entry.teamNumber} down`}
                >
                  ▼
                </button>
              </td>
              <td>{index + 1}</td>
              <td className="ranking-table-team">{entry.teamNumber}</td>
              <td>{entry.compositeScore.toFixed(3)}</td>
              <td>{entry.epaTotalPoints.toFixed(1)}</td>
              <td>{entry.scoutedAvgPoints !== null ? entry.scoutedAvgPoints.toFixed(1) : "—"}</td>
              <td>{entry.tbaQualRank ?? "—"}</td>
              <td>{entry.projectedRank}</td>
              <td>{(entry.tbaWinRate * 100).toFixed(0)}%</td>
              <td>{entry.projectedFinalRps.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rankings.length === 0 && <p className="ranking-table-empty">No rankings yet — generate a scenario.</p>}
    </div>
  );
}

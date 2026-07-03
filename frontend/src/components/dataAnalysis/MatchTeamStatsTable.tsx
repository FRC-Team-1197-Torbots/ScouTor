import type { TeamMatchScore } from "../../types/matchOverlay";
import { activeGameConfig } from "../../config/games/active";
import "./MatchTeamStatsTable.css";

interface MatchTeamStatsTableProps {
  teams: TeamMatchScore[];
}

function climbLabel(result: unknown): string {
  const option = activeGameConfig.endgame.climbOptions.find((o) => o.value === result);
  return option?.label ?? String(result);
}

export default function MatchTeamStatsTable({ teams }: MatchTeamStatsTableProps) {
  if (teams.length === 0) return null;

  return (
    <div className="match-team-stats-table-wrap">
      <table className="match-team-stats-table">
        <thead>
          <tr>
            <th>Team</th>
            <th>Alliance</th>
            <th>Final score</th>
            <th>{activeGameConfig.auto.mobility.onLabel}</th>
            <th>Auto {activeGameConfig.auto.fuel.label}</th>
            <th>{activeGameConfig.auto.level1Climb.onLabel}</th>
            <th>Teleop {activeGameConfig.teleop.fuel.label}</th>
            <th>{activeGameConfig.teleop.defense.onLabel}</th>
            <th>Endgame</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team, i) => (
            <tr key={`${team.teamNumber}-${team.alliance}-${team.alliancePosition}-${i}`}>
              <td>{team.teamNumber}</td>
              <td className={`match-team-stats-alliance match-team-stats-alliance--${team.alliance}`}>
                {team.alliance} {team.alliancePosition}
              </td>
              <td>{team.finalScore.toFixed(1)}</td>
              <td>{team.auto.mobility ? "Yes" : "No"}</td>
              <td>{String(team.auto.fuel_scored ?? 0)}</td>
              <td>{team.auto.level1_climb ? "Yes" : "No"}</td>
              <td>{String(team.teleop.fuel_scored ?? 0)}</td>
              <td>{team.teleop.played_defense ? "Yes" : "No"}</td>
              <td>{climbLabel(team.endgame.climb_result)}</td>
              <td className="match-team-stats-source">
                {team.source === "human" ? (
                  <span className="match-team-stats-source-muted">human</span>
                ) : (
                  `${team.source} · ${team.confidence.toFixed(2)}`
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

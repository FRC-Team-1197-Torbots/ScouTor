import type { Alliance, AlliancePosition } from "../../types/scouting";
import { useTeamScoringTimeline } from "../../hooks/useTeamScoringTimeline";
import { usePitRecord } from "../../hooks/usePitRecord";
import { activeGameConfig } from "../../config/games/active";
import "./TeamBriefCard.css";

interface TeamBriefCardProps {
  teamNumber: number;
  alliance: Alliance;
  alliancePosition: AlliancePosition;
  eventKey: string;
}

export default function TeamBriefCard({
  teamNumber,
  alliance,
  alliancePosition,
  eventKey,
}: TeamBriefCardProps) {
  const { timeline, loading: timelineLoading } = useTeamScoringTimeline(eventKey, teamNumber);
  const { record: pitRecord, loading: pitLoading } = usePitRecord(eventKey, teamNumber);

  const avgScore = timeline && timeline.meanScore.length > 0
    ? timeline.meanScore[timeline.meanScore.length - 1]
    : null;

  const pit = pitRecord?.pit;

  return (
    <div className="team-brief-card">
      <div className="team-brief-card-header">
        <span className="team-brief-card-team">{teamNumber}</span>
        <span className={`team-brief-card-alliance team-brief-card-alliance--${alliance}`}>
          {alliance} {alliancePosition}
        </span>
      </div>

      <div className="team-brief-card-stat">
        {timelineLoading && <span className="team-brief-card-status">Loading…</span>}
        {!timelineLoading && avgScore !== null && (
          <>
            Avg scouted score: <strong>{avgScore.toFixed(1)}</strong> ({timeline!.matchCount} match
            {timeline!.matchCount === 1 ? "" : "es"})
          </>
        )}
        {!timelineLoading && avgScore === null && (
          <span className="team-brief-card-status">Not yet scouted at this event.</span>
        )}
      </div>

      <div className="team-brief-card-pit">
        {pitLoading && <span className="team-brief-card-status">Loading pit data…</span>}
        {!pitLoading && !pit && (
          <span className="team-brief-card-status">Not yet pit-scouted.</span>
        )}
        {!pitLoading && pit && (
          <dl className="team-brief-card-pit-list">
            <dt>{activeGameConfig.pit.drivetrainType.label}</dt>
            <dd>{String(pit.drivetrain_type || "—")}</dd>
            <dt>{activeGameConfig.pit.gamePieceHandling.label}</dt>
            <dd>{String(pit.game_piece_handling || "—")}</dd>
            <dt>{activeGameConfig.pit.autoCapabilities.label}</dt>
            <dd>{String(pit.auto_capabilities || "—")}</dd>
            {!!pit.notes && (
              <>
                <dt>{activeGameConfig.pit.notes.label}</dt>
                <dd>{String(pit.notes)}</dd>
              </>
            )}
          </dl>
        )}
      </div>
    </div>
  );
}

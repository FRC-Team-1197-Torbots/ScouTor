import { useState } from "react";
import { useEvent } from "../store/EventContext";
import { useTeamScoringTimeline } from "../hooks/useTeamScoringTimeline";
import TeamPicker from "../components/dataAnalysis/TeamPicker";
import TeamScoringChart from "../components/dataAnalysis/TeamScoringChart";
import "./DataAnalysis.css";

export default function DataAnalysis() {
  const { selectedEvent } = useEvent();
  const [teamNumber, setTeamNumber] = useState<number | null>(null);
  const { timeline, loading, error } = useTeamScoringTimeline(
    selectedEvent?.key ?? null,
    teamNumber,
  );

  if (!selectedEvent) {
    return (
      <div className="data-analysis">
        <div className="data-analysis-no-event">No event selected — choose one from the header.</div>
      </div>
    );
  }

  return (
    <div className="data-analysis">
      <div className="data-analysis-toolbar">
        <div className="data-analysis-role">Analyst</div>
        <h1 className="data-analysis-title">Data &amp; Analysis</h1>
        <div className="data-analysis-event">
          {selectedEvent.name} &middot; {selectedEvent.year}
        </div>
      </div>

      <section className="data-analysis-section">
        <h2>Team Scoring Over Time</h2>
        <TeamPicker
          year={selectedEvent.year}
          eventKey={selectedEvent.key}
          selectedTeamNumber={teamNumber}
          onSelect={setTeamNumber}
        />

        {teamNumber !== null && (
          <>
            {loading && <p className="data-analysis-status">Loading…</p>}
            {error && <div className="data-analysis-error">{error}</div>}
            {!loading && !error && timeline && <TeamScoringChart timeline={timeline} />}
          </>
        )}
      </section>
    </div>
  );
}

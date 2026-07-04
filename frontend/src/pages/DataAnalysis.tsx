import { useState } from "react";
import { useEvent } from "../store/EventContext";
import { useTeamScoringTimeline } from "../hooks/useTeamScoringTimeline";
import { useMatchScoutingOverlay } from "../hooks/useMatchScoutingOverlay";
import { useShotLocations } from "../hooks/useShotLocations";
import TeamPicker from "../components/dataAnalysis/TeamPicker";
import TeamScoringChart from "../components/dataAnalysis/TeamScoringChart";
import MatchOverlayChart from "../components/dataAnalysis/MatchOverlayChart";
import MatchTeamStatsTable from "../components/dataAnalysis/MatchTeamStatsTable";
import ShotHeatMap from "../components/dataAnalysis/ShotHeatMap";
import "./DataAnalysis.css";

export default function DataAnalysis() {
  const { selectedEvent } = useEvent();
  const [teamNumber, setTeamNumber] = useState<number | null>(null);
  const { timeline, loading, error } = useTeamScoringTimeline(
    selectedEvent?.key ?? null,
    teamNumber,
  );
  const { locations, loading: locationsLoading, error: locationsError } = useShotLocations(
    selectedEvent?.key ?? null,
    teamNumber,
  );

  const [matchNumber, setMatchNumber] = useState<number | null>(null);
  const { overlay, loading: overlayLoading, error: overlayError } = useMatchScoutingOverlay(
    selectedEvent?.key ?? null,
    matchNumber,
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

            {locationsLoading && <p className="data-analysis-status">Loading shot locations…</p>}
            {locationsError && <div className="data-analysis-error">{locationsError}</div>}
            {!locationsLoading && !locationsError && (
              <ShotHeatMap locations={locations} />
            )}
          </>
        )}
      </section>

      <section className="data-analysis-section">
        <h2>Match Analysis</h2>
        <label className="data-analysis-match-label">
          Match #
          <input
            className="data-analysis-match-input"
            type="number"
            min={1}
            inputMode="numeric"
            placeholder="1"
            value={matchNumber ?? ""}
            onChange={(e) => {
              const n = parseInt(e.target.value, 10);
              setMatchNumber(Number.isNaN(n) || n < 1 ? null : n);
            }}
          />
        </label>

        {matchNumber !== null && (
          <>
            {overlayLoading && <p className="data-analysis-status">Loading…</p>}
            {overlayError && <div className="data-analysis-error">{overlayError}</div>}
            {!overlayLoading && !overlayError && overlay && (
              <>
                <MatchOverlayChart overlay={overlay} />
                <MatchTeamStatsTable teams={overlay.teams} />
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

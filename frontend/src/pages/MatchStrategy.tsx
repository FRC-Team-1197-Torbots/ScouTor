import { Outlet } from "react-router-dom";
import { useEvent } from "../store/EventContext";
import { useHomeTeamMatches } from "../hooks/useHomeTeamMatches";
import MatchStrategySidebar from "../components/matchStrategy/MatchStrategySidebar";
import "./MatchStrategy.css";

export default function MatchStrategy() {
  const { selectedEvent } = useEvent();
  const { matches, loading, error } = useHomeTeamMatches(
    selectedEvent?.year ?? null,
    selectedEvent?.key ?? null,
  );

  if (!selectedEvent) {
    return (
      <div className="match-strategy">
        <div className="match-strategy-no-event">No event selected — choose one from the header.</div>
      </div>
    );
  }

  return (
    <div className="match-strategy">
      <div className="match-strategy-toolbar">
        <div className="match-strategy-role">Strategist</div>
        <h1 className="match-strategy-title">Match Strategy</h1>
        <div className="match-strategy-event">
          {selectedEvent.name} &middot; {selectedEvent.year}
        </div>
      </div>

      <div className="match-strategy-layout">
        <MatchStrategySidebar matches={matches} loading={loading} error={error} />
        <div className="match-strategy-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

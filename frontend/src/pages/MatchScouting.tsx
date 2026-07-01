import { useEvent } from "../store/EventContext";
import MatchScoutingForm from "../components/scouting/MatchScoutingForm";
import "./MatchScouting.css";

export default function MatchScouting() {
  const { selectedEvent } = useEvent();

  return (
    <div className="match-scouting-page">
      {!selectedEvent && (
        <div className="match-scouting-banner">
          No event selected — select an event in the header to associate data.
        </div>
      )}
      <MatchScoutingForm />
    </div>
  );
}

import { useEvent } from "../store/EventContext";
import PitScoutingForm from "../components/pitScouting/PitScoutingForm";
import "./PitScouting.css";

export default function PitScouting() {
  const { selectedEvent } = useEvent();

  return (
    <div className="pit-scouting-page">
      {!selectedEvent && (
        <div className="pit-scouting-banner">
          No event selected — select an event in the header to associate data.
        </div>
      )}
      <PitScoutingForm />
    </div>
  );
}

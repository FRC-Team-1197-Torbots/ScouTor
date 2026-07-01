import { useEvent } from "../store/EventContext";
import "./EventSelector.css";

export default function EventSelector() {
  const { selectedEvent, setSelectedEvent, events } = useEvent();

  if (events.length === 0) {
    return <span className="event-selector-empty">No events loaded</span>;
  }

  return (
    <select
      className="event-selector"
      value={selectedEvent?.key ?? ""}
      onChange={(e) => {
        const event = events.find((ev) => ev.key === e.target.value) ?? null;
        setSelectedEvent(event);
      }}
    >
      <option value="" disabled>Select event...</option>
      {events.map((ev) => (
        <option key={ev.key} value={ev.key}>
          {ev.name}
        </option>
      ))}
    </select>
  );
}

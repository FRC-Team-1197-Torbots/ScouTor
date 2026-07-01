import { useEffect } from "react";
import { useEvent } from "../store/EventContext";
import "./EventSelector.css";

export default function EventSelector() {
  const { selectedEvent, setSelectedEvent, events, loading, error, loadEvents } = useEvent();

  useEffect(() => {
    loadEvents(new Date().getFullYear());
  }, [loadEvents]);

  if (loading) return <span className="event-selector-status">Loading events...</span>;
  if (error)   return <span className="event-selector-status event-selector-error">{error}</span>;
  if (events.length === 0) return <span className="event-selector-status">No events found</span>;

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

import { createContext, useContext, useState, useCallback } from "react";
import type { ReactNode } from "react";
import type { FRCEvent } from "../types/event";
import { fetchEventsByYear } from "../api/events";
import { findClosestEvent } from "../utils/events";

interface EventContextValue {
  selectedEvent: FRCEvent | null;
  setSelectedEvent: (event: FRCEvent | null) => void;
  events: FRCEvent[];
  loading: boolean;
  error: string | null;
  loadEvents: (year: number) => Promise<void>;
}

const EventContext = createContext<EventContextValue | null>(null);

export function EventProvider({ children }: { children: ReactNode }) {
  const [selectedEvent, setSelectedEvent] = useState<FRCEvent | null>(null);
  const [events, setEvents] = useState<FRCEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async (year: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEventsByYear(year);
      setEvents(data);
      // Default to the event closest to today, but never override a
      // selection the user already made (e.g. by browsing another year).
      setSelectedEvent((current) => current ?? findClosestEvent(data));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <EventContext.Provider
      value={{ selectedEvent, setSelectedEvent, events, loading, error, loadEvents }}
    >
      {children}
    </EventContext.Provider>
  );
}

export function useEvent(): EventContextValue {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error("useEvent must be used inside EventProvider");
  return ctx;
}

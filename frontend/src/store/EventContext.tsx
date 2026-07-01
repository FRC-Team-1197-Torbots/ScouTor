import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { FRCEvent } from "../types/event";

interface EventContextValue {
  selectedEvent: FRCEvent | null;
  setSelectedEvent: (event: FRCEvent | null) => void;
  events: FRCEvent[];
  setEvents: (events: FRCEvent[]) => void;
}

const EventContext = createContext<EventContextValue | null>(null);

export function EventProvider({ children }: { children: ReactNode }) {
  const [selectedEvent, setSelectedEvent] = useState<FRCEvent | null>(null);
  const [events, setEvents] = useState<FRCEvent[]>([]);

  return (
    <EventContext.Provider value={{ selectedEvent, setSelectedEvent, events, setEvents }}>
      {children}
    </EventContext.Provider>
  );
}

export function useEvent(): EventContextValue {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error("useEvent must be used inside EventProvider");
  return ctx;
}

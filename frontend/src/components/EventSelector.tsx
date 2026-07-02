import { useEffect, useRef, useState } from "react";
import type { FRCEvent } from "../types/event";
import { useEvent } from "../store/EventContext";
import "./EventSelector.css";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_MIN = 2018;

// TBA event_type values for championship events
const CMP_TYPES = new Set([3, 4]);

function isChampionship(ev: FRCEvent): boolean {
  return ev.eventType !== null && CMP_TYPES.has(ev.eventType);
}

function weekLabel(ev: FRCEvent): string {
  if (isChampionship(ev)) return "CMP";
  if (ev.week === null) return "Off";
  return `W${ev.week + 1}`;
}

function deriveWeekChips(events: FRCEvent[]): string[] {
  const seen = new Set<string>();
  for (const ev of events) seen.add(weekLabel(ev));
  // Sort: W1–W9, CMP, Off
  return [...seen].sort((a, b) => {
    const order = (s: string) =>
      s === "Off" ? 99 : s === "CMP" ? 90 : parseInt(s.slice(1));
    return order(a) - order(b);
  });
}

function applyFilters(
  events: FRCEvent[],
  week: string | null,
  region: string
): FRCEvent[] {
  return events.filter((ev) => {
    if (week && weekLabel(ev) !== week) return false;
    if (region) {
      const r = region.toLowerCase();
      if (
        !ev.stateProv?.toLowerCase().includes(r) &&
        !ev.location.toLowerCase().includes(r) &&
        !ev.name.toLowerCase().includes(r)
      )
        return false;
    }
    return true;
  });
}

export default function EventSelector() {
  const { selectedEvent, setSelectedEvent, events, loading, error, loadEvents } =
    useEvent();

  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(CURRENT_YEAR);
  const [weekFilter, setWeekFilter] = useState<string | null>(null);
  const [regionFilter, setRegionFilter] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Load events whenever year changes
  useEffect(() => {
    loadEvents(year);
    setWeekFilter(null);
    setRegionFilter("");
  }, [year, loadEvents]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handle(e: MouseEvent) {
      if (
        !panelRef.current?.contains(e.target as Node) &&
        !triggerRef.current?.contains(e.target as Node)
      )
        setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  function selectEvent(ev: FRCEvent) {
    setSelectedEvent(ev);
    setOpen(false);
  }

  function changeYear(delta: number) {
    setYear((y) => Math.max(YEAR_MIN, Math.min(CURRENT_YEAR, y + delta)));
  }

  const weekChips = deriveWeekChips(events);
  const filtered = applyFilters(events, weekFilter, regionFilter);

  return (
    <div className="es-root">
      <button
        ref={triggerRef}
        type="button"
        className={`es-trigger ${open ? "open" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="es-trigger-label">
          {selectedEvent ? selectedEvent.name : "Select event…"}
        </span>
        <span className="es-trigger-caret" aria-hidden>▾</span>
      </button>

      {open && (
        <div ref={panelRef} className="es-panel" role="dialog" aria-label="Event picker">
          {/* Year navigation */}
          <div className="es-year-row">
            <button
              type="button"
              className="es-year-btn"
              onClick={() => changeYear(-1)}
              disabled={year <= YEAR_MIN}
              aria-label="Previous year"
            >
              ‹
            </button>
            <span className="es-year-label">{year}</span>
            <button
              type="button"
              className="es-year-btn"
              onClick={() => changeYear(1)}
              disabled={year >= CURRENT_YEAR}
              aria-label="Next year"
            >
              ›
            </button>
          </div>

          {/* Week chips */}
          {weekChips.length > 0 && (
            <div className="es-chips" role="group" aria-label="Filter by week">
              <button
                type="button"
                className={`es-chip ${weekFilter === null ? "active" : ""}`}
                onClick={() => setWeekFilter(null)}
              >
                All
              </button>
              {weekChips.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={`es-chip ${weekFilter === w ? "active" : ""}`}
                  onClick={() => setWeekFilter(weekFilter === w ? null : w)}
                >
                  {w}
                </button>
              ))}
            </div>
          )}

          {/* Region search */}
          <input
            className="es-region-input"
            type="text"
            placeholder="Filter by state, region, or name…"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
          />

          {/* Event list */}
          <div className="es-list" role="listbox" aria-label="Events">
            {loading && <div className="es-status">Loading…</div>}
            {error && <div className="es-status es-status--error">{error}</div>}
            {!loading && !error && filtered.length === 0 && (
              <div className="es-status">No events match</div>
            )}
            {filtered.map((ev) => (
              <button
                key={ev.key}
                type="button"
                role="option"
                aria-selected={selectedEvent?.key === ev.key}
                className={`es-option ${selectedEvent?.key === ev.key ? "selected" : ""}`}
                onClick={() => selectEvent(ev)}
              >
                <span className="es-option-week">{weekLabel(ev)}</span>
                <span className="es-option-body">
                  <span className="es-option-name">{ev.name}</span>
                  <span className="es-option-loc">{ev.location}</span>
                </span>
                <span className="es-option-date">
                  {new Date(ev.startDate).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

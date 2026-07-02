import { useEffect, useRef, useState } from "react";
import type { FRCEvent } from "../types/event";
import { useEvent } from "../store/EventContext";
import { fetchTeamEvents } from "../api/teams";
import "./EventSelector.css";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_MIN = 2018;
const HOME_TEAM_NUMBER = parseInt(import.meta.env.VITE_HOME_TEAM ?? "1197", 10);
const HOME_TEAM_KEY = `frc${HOME_TEAM_NUMBER}`;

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
  return [...seen].sort((a, b) => {
    const order = (s: string) =>
      s === "Off" ? 99 : s === "CMP" ? 90 : parseInt(s.slice(1));
    return order(a) - order(b);
  });
}

// "My Events" filter — null means off, true means active
function applyFilters(
  events: FRCEvent[],
  myEventKeys: Set<string>,
  myEventsActive: boolean,
  week: string | null,
  region: string
): FRCEvent[] {
  return events.filter((ev) => {
    if (myEventsActive && !myEventKeys.has(ev.key)) return false;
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
  const [myEventKeys, setMyEventKeys] = useState<Set<string>>(new Set());
  const [myEventsActive, setMyEventsActive] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Load all events + home team's events whenever year changes
  useEffect(() => {
    loadEvents(year);
    setWeekFilter(null);
    setRegionFilter("");
    setMyEventsActive(false);
    setMyEventKeys(new Set());

    let cancelled = false;
    fetchTeamEvents(HOME_TEAM_KEY, year)
      .then((teamEvents) => {
        if (cancelled) return;
        const keys = new Set(teamEvents.map((e) => e.key));
        setMyEventKeys(keys);
        if (keys.size > 0) setMyEventsActive(true); // auto-activate when team has events
      })
      .catch(() => {
        // Team events unavailable — proceed without the filter
      });
    return () => { cancelled = true; };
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

  const weekChips = deriveWeekChips(
    myEventsActive
      ? events.filter((e) => myEventKeys.has(e.key))
      : events
  );
  const filtered = applyFilters(events, myEventKeys, myEventsActive, weekFilter, regionFilter);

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

          {/* My Events + week chips */}
          <div className="es-chips" role="group" aria-label="Filters">
            {myEventKeys.size > 0 && (
              <button
                type="button"
                className={`es-chip es-chip--my ${myEventsActive ? "active" : ""}`}
                onClick={() => {
                  setMyEventsActive((v) => !v);
                  setWeekFilter(null);
                }}
                title={`Events Team ${HOME_TEAM_NUMBER} is attending`}
              >
                ★ Team {HOME_TEAM_NUMBER}
              </button>
            )}

            {!myEventsActive && (
              <button
                type="button"
                className={`es-chip ${weekFilter === null ? "active" : ""}`}
                onClick={() => setWeekFilter(null)}
              >
                All
              </button>
            )}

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
                className={`es-option ${selectedEvent?.key === ev.key ? "selected" : ""} ${myEventKeys.has(ev.key) ? "my-event" : ""}`}
                onClick={() => selectEvent(ev)}
              >
                <span className="es-option-week">{weekLabel(ev)}</span>
                <span className="es-option-body">
                  <span className="es-option-name">
                    {myEventKeys.has(ev.key) && (
                      <span className="es-option-star" aria-label="Team attending">★ </span>
                    )}
                    {ev.name}
                  </span>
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

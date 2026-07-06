import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import EventSelector from "./EventSelector";
import { useSyncQueue } from "../hooks/useSyncQueue";
import "./Layout.css";

const NAV_LINKS = [
  { to: "/",                 label: "Home"               },
  { to: "/match-scouting",  label: "Match Scouting"     },
  { to: "/pit-scouting",    label: "Pit Scouting"       },
  { to: "/match-strategy",  label: "Match Strategy"     },
  { to: "/alliance-sim",    label: "Alliance Sim"       },
  { to: "/alliance-aid",    label: "Alliance Aid"       },
  { to: "/data",            label: "Data"               },
  { to: "/sync",            label: "Sync"               },
];

export default function Layout() {
  const { pending } = useSyncQueue();
  // Phone only: the nav collapses behind this toggle so the sticky header
  // stays a single compact row instead of permanently eating a few lines of
  // vertical space above the scouting form. Desktop/tablet ignore this —
  // their nav is always visible (see Layout.css's media query scoping).
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="layout">
      <header className="layout-header">
        <span className="layout-brand">ScouTor</span>

        <button
          type="button"
          className="layout-nav-toggle"
          onClick={() => setNavOpen((o) => !o)}
          aria-expanded={navOpen}
          aria-label={navOpen ? "Close navigation" : "Open navigation"}
        >
          <span aria-hidden="true">{navOpen ? "✕" : "☰"}</span>
          {!navOpen && pending.length > 0 && (
            <span className="layout-nav-badge layout-nav-badge--toggle">{pending.length}</span>
          )}
        </button>

        <nav className={`layout-nav ${navOpen ? "open" : ""}`}>
          {NAV_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setNavOpen(false)}
              className={({ isActive }) =>
                ["layout-nav-link", isActive ? "active" : ""].join(" ").trim()
              }
            >
              {label}
              {to === "/sync" && pending.length > 0 && (
                <span className="layout-nav-badge">{pending.length}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="layout-event">
          <EventSelector />
        </div>
      </header>

      <main className="layout-main">
        <Outlet />
      </main>
    </div>
  );
}

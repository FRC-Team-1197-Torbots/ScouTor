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

  return (
    <div className="layout">
      <header className="layout-header">
        <span className="layout-brand">ScouTor</span>
        <nav className="layout-nav">
          {NAV_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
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

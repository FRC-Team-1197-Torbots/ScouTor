import { NavLink } from "react-router-dom";
import type { FRCMatch } from "../../types/match";
import { isCompleted, matchLabel } from "../../types/match";
import "./MatchStrategySidebar.css";

interface MatchStrategySidebarProps {
  matches: FRCMatch[];
  loading: boolean;
  error: string | null;
}

export default function MatchStrategySidebar({ matches, loading, error }: MatchStrategySidebarProps) {
  return (
    <nav className="match-strategy-sidebar" aria-label="Our matches">
      {loading && <p className="match-strategy-sidebar-status">Loading matches…</p>}
      {error && <p className="match-strategy-sidebar-status match-strategy-sidebar-status--error">{error}</p>}
      {!loading && !error && matches.length === 0 && (
        <p className="match-strategy-sidebar-status">No matches scheduled yet.</p>
      )}
      <ul className="match-strategy-sidebar-list">
        {matches.map((match) => (
          <li key={match.key}>
            <NavLink
              to={`/match-strategy/${match.key}`}
              className={({ isActive }) =>
                ["match-strategy-sidebar-item", isActive ? "active" : "", isCompleted(match) ? "played" : ""]
                  .join(" ")
                  .trim()
              }
            >
              {matchLabel(match)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

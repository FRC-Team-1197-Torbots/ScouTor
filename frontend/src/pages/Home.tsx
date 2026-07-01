import { Link } from "react-router-dom";
import "./Home.css";

const CAPABILITIES = [
  {
    to: "/match-scouting",
    title: "Match Scouting",
    description: "Per-robot data collection during a match. Works offline.",
    role: "Scouts",
  },
  {
    to: "/pit-scouting",
    title: "Pit Scouting",
    description: "Robot capability data collected in the pit between matches.",
    role: "Pit Scouts",
  },
  {
    to: "/match-strategy",
    title: "Match Strategy",
    description: "Pre-match plan builder with role assignments and auto paths.",
    role: "Strategist",
  },
  {
    to: "/alliance-sim",
    title: "Alliance Selection Sim",
    description: "Simulate draft scenarios and projected alliance compositions.",
    role: "Strategist",
  },
  {
    to: "/alliance-aid",
    title: "Alliance Selection Aid",
    description: "Live ranked pick list and quick team lookup during selection.",
    role: "Strategist",
  },
  {
    to: "/data",
    title: "Data & Analysis",
    description: "Aggregated stats, team comparisons, and exportable reports.",
    role: "Analyst",
  },
];

export default function Home() {
  return (
    <div className="home">
      <div className="home-header">
        <h1 className="home-title">ScouTor</h1>
        <p className="home-subtitle">FRC Scouting System</p>
      </div>

      <div className="capability-grid">
        {CAPABILITIES.map(({ to, title, description, role }) => (
          <Link key={to} to={to} className="capability-card">
            <div className="capability-role">{role}</div>
            <h2 className="capability-title">{title}</h2>
            <p className="capability-description">{description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

import type { Scenario } from "../../types/allianceSim";
import "./ScenarioList.css";

interface ScenarioListProps {
  scenarios: Scenario[];
  selectedIds: number[];
  onToggleSelect: (id: number) => void;
  onDelete: (id: number) => void;
}

export default function ScenarioList({
  scenarios,
  selectedIds,
  onToggleSelect,
  onDelete,
}: ScenarioListProps) {
  if (scenarios.length === 0) {
    return <p className="scenario-list-empty">No saved scenarios yet.</p>;
  }

  return (
    <ul className="scenario-list">
      {scenarios.map((scenario) => (
        <li key={scenario.id} className="scenario-list-item">
          <label className="scenario-list-select">
            <input
              type="checkbox"
              checked={selectedIds.includes(scenario.id)}
              onChange={() => onToggleSelect(scenario.id)}
            />
            <span className="scenario-list-name">{scenario.name}</span>
          </label>
          <span className={`scenario-list-badge scenario-list-badge--${scenario.method}`}>
            {scenario.method === "auto" ? "Auto" : "Edited"}
          </span>
          <span className="scenario-list-date">
            {new Date(scenario.createdAt).toLocaleString()}
          </span>
          <button
            type="button"
            className="scenario-list-delete"
            onClick={() => onDelete(scenario.id)}
          >
            Delete
          </button>
        </li>
      ))}
    </ul>
  );
}

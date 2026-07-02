import type { Scenario } from "../../types/allianceSim";
import "./ScenarioComparison.css";

interface ScenarioComparisonProps {
  scenarios: Scenario[];
}

export default function ScenarioComparison({ scenarios }: ScenarioComparisonProps) {
  if (scenarios.length < 2) {
    return (
      <p className="scenario-comparison-empty">
        Select at least two saved scenarios to compare them side by side.
      </p>
    );
  }

  return (
    <div className="scenario-comparison">
      {scenarios.map((scenario) => (
        <div key={scenario.id} className="scenario-comparison-card">
          <div className="scenario-comparison-header">
            <span className="scenario-comparison-name">{scenario.name}</span>
            <span className="scenario-comparison-method">
              {scenario.method === "auto" ? "Auto-generated" : "User-edited"}
            </span>
          </div>
          <ul className="scenario-comparison-alliances">
            {scenario.alliances.map((slot) => (
              <li key={slot.seed}>
                <span className="scenario-comparison-seed">#{slot.seed}</span>{" "}
                <span className="scenario-comparison-captain">{slot.captain}</span>
                {slot.picks.length > 0 && (
                  <span className="scenario-comparison-picks"> + {slot.picks.join(", ")}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

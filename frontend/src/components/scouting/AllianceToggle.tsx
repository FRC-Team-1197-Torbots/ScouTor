import type { Alliance } from "../../types/scouting";
import "./AllianceToggle.css";

interface AllianceToggleProps {
  value: Alliance;
  onChange: (value: Alliance) => void;
}

export default function AllianceToggle({ value, onChange }: AllianceToggleProps) {
  return (
    <div className="alliance-toggle">
      <span className="alliance-toggle-label">Alliance</span>
      <div className="alliance-toggle-buttons">
        <button
          type="button"
          className={`alliance-btn alliance-btn--red ${value === "red" ? "active" : ""}`}
          onClick={() => onChange("red")}
        >
          Red
        </button>
        <button
          type="button"
          className={`alliance-btn alliance-btn--blue ${value === "blue" ? "active" : ""}`}
          onClick={() => onChange("blue")}
        >
          Blue
        </button>
      </div>
    </div>
  );
}

import { useState } from "react";
import "./SaveScenarioForm.css";

interface SaveScenarioFormProps {
  onSave: (name: string) => void;
  disabled: boolean;
}

export default function SaveScenarioForm({ onSave, disabled }: SaveScenarioFormProps) {
  const [name, setName] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(name.trim());
    setName("");
  }

  return (
    <form className="save-scenario-form" onSubmit={handleSubmit}>
      <input
        type="text"
        className="save-scenario-input"
        placeholder="Scenario name (e.g. Post-quals baseline)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        disabled={disabled}
      />
      <button type="submit" className="save-scenario-button" disabled={disabled || !name.trim()}>
        Save Scenario
      </button>
    </form>
  );
}

import { useEffect, useId, useState } from "react";
import { useScouts } from "../../hooks/useScouts";
import { loadLastScoutName, saveLastScoutName } from "../../utils/scoutIdentity";
import "./ScoutNamePicker.css";

interface ScoutNamePickerProps {
  value: string;
  onChange: (name: string) => void;
}

const ADD_NEW = "__add_new__";

// Shared by PreMatch.tsx (match scouting) and PitScoutingForm.tsx (pit
// scouting) — one roster, one registration flow. See docs/adr/0011: no
// auth, idempotent-by-name registration, and a plain-text fallback (not a
// new offline queue) when the roster can't be reached.
export default function ScoutNamePicker({ value, onChange }: ScoutNamePickerProps) {
  const { scouts, loading, error, register } = useScouts();
  const inputId = useId();
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Pre-fill from this device's last-used name, once, unless the form
  // already has a value (e.g. resuming a draft).
  useEffect(() => {
    if (!value) {
      const remembered = loadLastScoutName();
      if (remembered) onChange(remembered);
    }
    // Intentionally run once on mount only — not on every value/onChange
    // identity change, which would fight the scout's own edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectExisting(name: string) {
    onChange(name);
    saveLastScoutName(name);
  }

  async function saveNewScout() {
    const name = draftName.trim();
    if (!name) return;
    setRegisterError(null);
    try {
      const scout = await register(name);
      selectExisting(scout.name);
      setAdding(false);
      setDraftName("");
    } catch {
      setRegisterError("Couldn't register — try again, or just type your name below.");
    }
  }

  const rosterUnavailable = !!error || (loading && scouts.length === 0);

  if (rosterUnavailable || adding) {
    return (
      <div className="field-group">
        <label className="field-label" htmlFor={inputId}>
          Scout Name
        </label>
        <input
          id={inputId}
          className="field-input"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={adding ? draftName : value}
          onChange={(e) => (adding ? setDraftName(e.target.value) : onChange(e.target.value))}
        />
        {adding && (
          <div className="scout-picker-actions">
            <button type="button" className="scout-picker-btn scout-picker-btn--save" onClick={saveNewScout}>
              Save
            </button>
            <button
              type="button"
              className="scout-picker-btn scout-picker-btn--cancel"
              onClick={() => {
                setAdding(false);
                setDraftName("");
                setRegisterError(null);
              }}
            >
              Cancel
            </button>
          </div>
        )}
        {registerError && <p className="scout-picker-error">{registerError}</p>}
        {!adding && rosterUnavailable && !loading && (
          <p className="scout-picker-hint">Scout list unavailable — type your name directly.</p>
        )}
      </div>
    );
  }

  const knownNames = scouts.map((s) => s.name);
  const options = value && !knownNames.includes(value) ? [value, ...knownNames] : knownNames;

  return (
    <div className="field-group">
      <label className="field-label" htmlFor={inputId}>
        Scout Name
      </label>
      <select
        id={inputId}
        className="field-input"
        value={value}
        onChange={(e) => {
          if (e.target.value === ADD_NEW) {
            setAdding(true);
            setDraftName("");
          } else {
            selectExisting(e.target.value);
          }
        }}
      >
        <option value="" disabled>
          Select your name
        </option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        <option value={ADD_NEW}>+ Add yourself</option>
      </select>
    </div>
  );
}

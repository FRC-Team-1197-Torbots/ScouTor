import { useId } from "react";
import gameConfig from "../../../../config/games/2026.json";
import type { PitCapabilities2026 } from "./types";
import "../../Phase.css";
import "../../PreMatch.css";

const { pit: config } = gameConfig;

interface PitFieldsProps {
  data: PitCapabilities2026;
  onChange: (data: PitCapabilities2026) => void;
}

export default function PitFields2026({ data, onChange }: PitFieldsProps) {
  const drivetrainId = useId();
  const weightId = useId();
  const lengthId = useId();
  const widthId = useId();
  const handlingId = useId();
  const autoId = useId();
  const notesId = useId();
  const hopperCapacityId = useId();
  const noHopperId = useId();

  const set = <K extends keyof PitCapabilities2026>(key: K, value: PitCapabilities2026[K]) =>
    onChange({ ...data, [key]: value });

  return (
    <div className="phase">
      <div className="field-group">
        <label className="field-label" htmlFor={drivetrainId}>
          {config.drivetrainType.label}
        </label>
        <select
          id={drivetrainId}
          className="field-input"
          value={data.drivetrainType}
          onChange={(e) => set("drivetrainType", e.target.value)}
        >
          <option value="" disabled>
            Select drivetrain
          </option>
          {config.drivetrainType.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="phase-section phase-section--row">
        <div className="field-group">
          <label className="field-label" htmlFor={weightId}>
            {config.weight.label}
          </label>
          <input
            id={weightId}
            className="field-input"
            type="number"
            inputMode="decimal"
            min={0}
            value={data.weightLbs || ""}
            onChange={(e) => set("weightLbs", Number(e.target.value) || 0)}
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor={lengthId}>
            {config.length.label}
          </label>
          <input
            id={lengthId}
            className="field-input"
            type="number"
            inputMode="decimal"
            min={0}
            value={data.lengthIn || ""}
            onChange={(e) => set("lengthIn", Number(e.target.value) || 0)}
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor={widthId}>
            {config.width.label}
          </label>
          <input
            id={widthId}
            className="field-input"
            type="number"
            inputMode="decimal"
            min={0}
            value={data.widthIn || ""}
            onChange={(e) => set("widthIn", Number(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor={handlingId}>
          {config.gamePieceHandling.label}
        </label>
        <textarea
          id={handlingId}
          className="field-textarea"
          rows={3}
          value={data.gamePieceHandling}
          onChange={(e) => set("gamePieceHandling", e.target.value)}
        />
        <p className="phase-hint">{config.gamePieceHandling.hint}</p>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor={autoId}>
          {config.autoCapabilities.label}
        </label>
        <textarea
          id={autoId}
          className="field-textarea"
          rows={3}
          value={data.autoCapabilities}
          onChange={(e) => set("autoCapabilities", e.target.value)}
        />
        <p className="phase-hint">{config.autoCapabilities.hint}</p>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor={notesId}>
          {config.notes.label}
        </label>
        <textarea
          id={notesId}
          className="field-textarea"
          rows={3}
          value={data.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor={hopperCapacityId}>
          {config.hopperCapacity.label}
        </label>
        <input
          id={hopperCapacityId}
          className="field-input"
          type="number"
          inputMode="numeric"
          min={1}
          disabled={data.noHopper}
          value={data.hopperCapacity ?? ""}
          onChange={(e) => {
            const raw = e.target.value;
            set("hopperCapacity", raw === "" ? null : Math.max(1, parseInt(raw, 10) || 1));
          }}
          placeholder={data.noHopper ? "N/A — no hopper" : "e.g. 20"}
        />
        <p className="phase-hint">{config.hopperCapacity.hint}</p>
        <button
          type="button"
          className={`toggle-btn ${data.noHopper ? "active" : ""}`}
          onClick={() => {
            const nextNoHopper = !data.noHopper;
            onChange({ ...data, noHopper: nextNoHopper, hopperCapacity: nextNoHopper ? null : data.hopperCapacity });
          }}
        >
          {config.noHopper.label}
        </button>
      </div>
    </div>
  );
}

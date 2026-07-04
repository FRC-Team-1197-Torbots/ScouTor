import { useState } from "react";
import type { Alliance, FuelShotValue } from "../../types/scouting";
import type { FuelInputMode } from "../../utils/fuelInputMode";
import Counter from "./Counter";
import FieldMap from "./FieldMap";
import FieldDiagram2026, { ALLIANCE_CROP, FIELD_ASPECT_RATIO } from "./games/2026/FieldDiagram2026";
import "./FuelShotInput.css";

const QUICK_FRACTIONS: { label: string; value: number }[] = [
  { label: "¼", value: 0.25 },
  { label: "⅓", value: 1 / 3 },
  { label: "½", value: 0.5 },
  { label: "⅔", value: 2 / 3 },
  { label: "¾", value: 0.75 },
  { label: "Full", value: 1 },
];

interface FuelShotInputProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onLog?: (type: string, value?: number | string | FuelShotValue) => void;
  alliance: Alliance;
  hopperCapacity: number | null;
  fuelInputMode: FuelInputMode;
  onToggleFuelInputMode: () => void;
}

// Fuel scoring input with two interchangeable modes, per ADR-0014:
//
// - "count": the traditional one-ball-at-a-time Counter. Also the forced
//   fallback whenever hopperCapacity is unknown (not yet pit-scouted, or the
//   team is marked as having no hopper) — never record a fraction that can't
//   be converted to a real ball count.
// - "fraction": pick roughly how much of the hopper was just emptied, then
//   tap where on the field the robot shot from. Committing immediately logs
//   a "fuel_shot" event and bumps the running total by the computed ball
//   count — the same displayed number a scout would see from Counter.
export default function FuelShotInput({
  label,
  value,
  onChange,
  onLog,
  alliance,
  hopperCapacity,
  fuelInputMode,
  onToggleFuelInputMode,
}: FuelShotInputProps) {
  const [pendingFraction, setPendingFraction] = useState<number | null>(null);

  const canUseFraction = fuelInputMode === "fraction" && hopperCapacity !== null;

  function commitShot(x: number, y: number) {
    if (pendingFraction === null || hopperCapacity === null) return;
    const balls = Math.round(pendingFraction * hopperCapacity);
    onChange(value + balls);
    onLog?.("fuel_shot", { fraction: pendingFraction, x, y });
    setPendingFraction(null);
  }

  return (
    <div className="fuel-shot-input">
      <div className="fuel-shot-input-header">
        <span className="fuel-shot-input-label">{label}</span>
        <span className="fuel-shot-input-value">{value}</span>
      </div>

      {canUseFraction ? (
        <>
          {pendingFraction === null ? (
            <div className="fuel-shot-input-fractions">
              {QUICK_FRACTIONS.map((f) => (
                <button
                  key={f.label}
                  type="button"
                  className="fuel-shot-input-fraction-btn"
                  onClick={() => setPendingFraction(f.value)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="fuel-shot-input-location">
              <FieldMap
                label="Tap where it shot from"
                value={null}
                onChange={(pos) => pos && commitShot(pos.x, pos.y)}
                aspectRatio={FIELD_ASPECT_RATIO}
                crop={ALLIANCE_CROP[alliance]}
                markerColor={alliance === "red" ? "var(--alliance-red)" : "var(--alliance-blue)"}
              >
                <FieldDiagram2026 />
              </FieldMap>
              <button
                type="button"
                className="fuel-shot-input-cancel"
                onClick={() => setPendingFraction(null)}
              >
                Cancel
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <Counter
            label=""
            value={value}
            onChange={onChange}
            onLog={(delta) => onLog?.("fuel", delta)}
          />
          {fuelInputMode === "fraction" && hopperCapacity === null && (
            <p className="fuel-shot-input-hint">
              Fraction input needs this team&rsquo;s pit-scouted hopper capacity — using ball count
              until then.
            </p>
          )}
        </>
      )}

      <button type="button" className="fuel-shot-input-mode-toggle" onClick={onToggleFuelInputMode}>
        {fuelInputMode === "fraction" ? "Switch to counting balls" : "Switch to fraction of hopper"}
      </button>
    </div>
  );
}

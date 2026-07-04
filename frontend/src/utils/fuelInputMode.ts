// Remembers a scout's preferred fuel input control on this device — a plain
// UI preference (like scoutIdentity.ts's name, or MatchScoutingForm.tsx's
// transition-hold setting), not scouted data. "count" is the default: the
// familiar existing behavior, with fraction-of-hopper as the opt-in.
export type FuelInputMode = "fraction" | "count";

const FUEL_INPUT_MODE_KEY = "scoutor_fuel_input_mode";

export function loadFuelInputMode(): FuelInputMode {
  return localStorage.getItem(FUEL_INPUT_MODE_KEY) === "fraction" ? "fraction" : "count";
}

export function saveFuelInputMode(mode: FuelInputMode): void {
  localStorage.setItem(FUEL_INPUT_MODE_KEY, mode);
}

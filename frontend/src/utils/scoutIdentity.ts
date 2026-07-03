// Remembers the last-picked scout name on this device — a plain UI
// preference (like MatchScoutingForm.tsx's transition-hold setting), not
// offline sync data. Pre-fills the picker for a returning scout but stays
// editable, since devices get handed between scouts during a shift change.
const SCOUT_NAME_KEY = "scoutor_scout_name";

export function loadLastScoutName(): string {
  return localStorage.getItem(SCOUT_NAME_KEY) ?? "";
}

export function saveLastScoutName(name: string): void {
  localStorage.setItem(SCOUT_NAME_KEY, name);
}

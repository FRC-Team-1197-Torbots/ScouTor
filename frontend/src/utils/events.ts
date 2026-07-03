import type { FRCEvent } from "../types/event";

// Returns the event whose [startDate, endDate] window is nearest to `now`
// (zero distance if `now` falls inside the window), or null if `events` is
// empty. Used to auto-select a sensible default event so the user isn't
// dropped on an empty picker.
export function findClosestEvent(events: FRCEvent[], now: Date = new Date()): FRCEvent | null {
  let closest: FRCEvent | null = null;
  let closestDistance = Infinity;

  for (const ev of events) {
    const start = new Date(ev.startDate).getTime();
    const end = new Date(ev.endDate).getTime();
    const nowMs = now.getTime();
    const distance = nowMs < start ? start - nowMs : nowMs > end ? nowMs - end : 0;

    if (distance < closestDistance) {
      closestDistance = distance;
      closest = ev;
    }
  }

  return closest;
}

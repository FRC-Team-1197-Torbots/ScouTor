import type { MatchScoutingRecord, QueuedRecord } from "../types/scouting";

export const QUEUE_KEY = "scoutor_match_queue";

function load(): QueuedRecord[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function save(queue: QueuedRecord[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function enqueue(record: MatchScoutingRecord): QueuedRecord {
  const entry: QueuedRecord = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    record,
    synced: false,
  };
  const queue = load();
  queue.push(entry);
  save(queue);
  return entry;
}

export function getQueue(): QueuedRecord[] {
  return load();
}

export function getPending(): QueuedRecord[] {
  return load().filter((r) => !r.synced);
}

export function markSynced(id: string): void {
  const queue = load().map((r) => (r.id === id ? { ...r, synced: true } : r));
  save(queue);
}

export function clearSynced(): void {
  save(load().filter((r) => !r.synced));
}

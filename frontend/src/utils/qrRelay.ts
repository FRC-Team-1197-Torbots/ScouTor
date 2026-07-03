import type { MatchScoutingRecord, QueuedRecord } from "../types/scouting";
import type { AckFrame, RecordFrame, RelayFrame } from "../types/sync";

// Total encoded-frame byte budget (envelope + chunk), chosen for reliable
// phone-camera scanning over raw density — see docs/adr/0005 for the
// measurement behind this number.
export const FRAME_BYTE_BUDGET = 280;
// Generous slack for the envelope fields (sid/ri/rn/fi/fn/keys) plus JSON
// escape expansion of the chunk itself (quotes/backslashes in the record's
// JSON cost 2 bytes once re-escaped). Being conservative here costs at most
// a slightly shorter chunk, never correctness — QR byte mode has plenty of
// headroom above our target frame size.
const ENVELOPE_OVERHEAD_ESTIMATE = 90;
const CHUNK_CHAR_BUDGET = FRAME_BYTE_BUDGET - ENVELOPE_OVERHEAD_ESTIMATE;

function generateSid(): string {
  return crypto.randomUUID().slice(0, 8);
}

// Splits by Unicode code point, not UTF-16 code unit, so a surrogate pair
// (e.g. an emoji in a scout's notes) is never cut in half.
function chunkString(text: string, maxCharsPerChunk: number): string[] {
  const codePoints = Array.from(text);
  if (codePoints.length === 0) return [""];
  const chunks: string[] = [];
  for (let i = 0; i < codePoints.length; i += maxCharsPerChunk) {
    chunks.push(codePoints.slice(i, i + maxCharsPerChunk).join(""));
  }
  return chunks;
}

export function buildRelaySession(records: QueuedRecord[]): { sid: string; frames: RecordFrame[] } {
  const sid = generateSid();
  const rn = records.length;
  const frames: RecordFrame[] = [];

  records.forEach((queued, ri) => {
    const json = JSON.stringify(queued.record);
    const chunks = chunkString(json, CHUNK_CHAR_BUDGET);
    chunks.forEach((c, fi) => {
      frames.push({ v: 1, t: "rec", sid, ri, rn, fi, fn: chunks.length, c });
    });
  });

  return { sid, frames };
}

export function encodeFrame(frame: RelayFrame): string {
  return JSON.stringify(frame);
}

function isRelayFrame(value: unknown): value is RelayFrame {
  if (typeof value !== "object" || value === null) return false;
  const f = value as Record<string, unknown>;
  if (f.v !== 1 || typeof f.sid !== "string") return false;
  if (f.t === "rec") {
    return (
      typeof f.ri === "number" &&
      typeof f.rn === "number" &&
      typeof f.fi === "number" &&
      typeof f.fn === "number" &&
      typeof f.c === "string"
    );
  }
  if (f.t === "ack") {
    return Array.isArray(f.res) && f.res.every((r) => r === 0 || r === 1);
  }
  return false;
}

export function decodeFrame(raw: string): RelayFrame | null {
  try {
    const parsed = JSON.parse(raw);
    return isRelayFrame(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

interface RecordProgress {
  fn: number;
  chunks: Map<number, string>;
}

export interface ReassemblyState {
  sid: string | null;
  rn: number | null;
  records: Map<number, RecordProgress>;
}

export function createReassemblyState(): ReassemblyState {
  return { sid: null, rn: null, records: new Map() };
}

// Pure — returns a new state, never mutates the one passed in. Re-ingesting
// a frame already seen (a looped or duplicate scan) is a no-op, not
// corruption, since chunks are keyed by frame index in a Map.
export function ingestFrame(state: ReassemblyState, raw: string): ReassemblyState {
  const frame = decodeFrame(raw);
  if (!frame || frame.t !== "rec") return state;

  // Establish the session from the first valid frame seen; ignore frames
  // from a different session (camera noise / a stray unrelated QR) rather
  // than resetting progress already made.
  if (state.sid !== null && frame.sid !== state.sid) return state;

  const records = new Map(state.records);
  const existing = records.get(frame.ri);
  const chunks = new Map(existing?.chunks ?? []);
  chunks.set(frame.fi, frame.c);
  records.set(frame.ri, { fn: frame.fn, chunks });

  return { sid: state.sid ?? frame.sid, rn: state.rn ?? frame.rn, records };
}

export function reassemblyProgress(state: ReassemblyState): {
  sid: string | null;
  recordsComplete: number;
  recordsTotal: number | null;
  currentRecord: { captured: number; total: number } | null;
} {
  let recordsComplete = 0;
  let currentRecord: { captured: number; total: number } | null = null;

  for (const [, progress] of [...state.records].sort(([a], [b]) => a - b)) {
    const complete = progress.chunks.size === progress.fn;
    if (complete) {
      recordsComplete += 1;
    } else if (currentRecord === null) {
      currentRecord = { captured: progress.chunks.size, total: progress.fn };
    }
  }

  return { sid: state.sid, recordsComplete, recordsTotal: state.rn, currentRecord };
}

export function isReassemblyComplete(state: ReassemblyState): boolean {
  if (state.rn === null || state.records.size !== state.rn) return false;
  for (let ri = 0; ri < state.rn; ri++) {
    const progress = state.records.get(ri);
    if (!progress || progress.chunks.size !== progress.fn) return false;
  }
  return true;
}

// Returns only records whose chunks are fully captured — safe to call
// before the whole batch is complete if a caller ever wants partial results.
export function extractRecords(state: ReassemblyState): { ri: number; record: MatchScoutingRecord }[] {
  const results: { ri: number; record: MatchScoutingRecord }[] = [];
  for (const [ri, progress] of [...state.records].sort(([a], [b]) => a - b)) {
    if (progress.chunks.size !== progress.fn) continue;
    const json = Array.from({ length: progress.fn }, (_, fi) => progress.chunks.get(fi) ?? "").join("");
    results.push({ ri, record: JSON.parse(json) as MatchScoutingRecord });
  }
  return results;
}

export function buildAckFrame(sid: string, results: (0 | 1)[]): AckFrame {
  return { v: 1, t: "ack", sid, res: results };
}

export function parseAck(raw: string): AckFrame | null {
  const frame = decodeFrame(raw);
  return frame && frame.t === "ack" ? frame : null;
}

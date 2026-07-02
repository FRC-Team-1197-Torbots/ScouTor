import { useCallback, useEffect, useRef, useState } from "react";
import type { MatchTimerPhase } from "../types/scouting";
import { activeGameConfig } from "../config/games/active";

// Match phase durations (seconds) — sourced from the active season's game config
export const MATCH_DURATION = activeGameConfig.match.totalDuration;
export const AUTO_DURATION = activeGameConfig.match.autoDuration;
export const ENDGAME_START = activeGameConfig.match.endgameStart;

export type TimerPhase = "idle" | MatchTimerPhase | "finished";

export interface MatchTimerState {
  phase: TimerPhase;
  elapsed: number;    // seconds since START
  remaining: number;  // seconds left on the *current phase's* clock
  isRunning: boolean;
}

function phaseFromElapsed(elapsed: number): TimerPhase {
  if (elapsed < AUTO_DURATION) return "auto";
  if (elapsed < ENDGAME_START) return "teleop";
  if (elapsed < MATCH_DURATION) return "endgame";
  return "finished";
}

// Matches the FRC driver station display: AUTO has its own clock that counts
// down from AUTO_DURATION to 0, then TELEOP (through ENDGAME) counts down as
// one continuous clock from the remaining match time to 0 — it does not
// keep counting down from the full match length across the AUTO/TELEOP line.
function remainingFor(elapsed: number, phase: TimerPhase): number {
  if (phase === "auto") return Math.max(AUTO_DURATION - elapsed, 0);
  return Math.max(MATCH_DURATION - elapsed, 0);
}

// No rule mandates a hold here — the manual has no pause between AUTO and
// TELEOP, audio cues aren't official markers, and this has been argued over
// without resolution. Rather than guess, make the hold length whatever the
// person watching a real match against this clock says it should be: 0 by
// default (matches the manual), tunable per-observation otherwise. AUTO
// itself is untouched; only how long TELEOP's clock stays pinned at its
// starting value before it starts counting down is adjustable.
function holdAdjustedElapsed(wallElapsed: number, transitionHoldSeconds: number): number {
  if (wallElapsed <= AUTO_DURATION || transitionHoldSeconds <= 0) return wallElapsed;
  return Math.max(AUTO_DURATION, wallElapsed - transitionHoldSeconds);
}

interface UseMatchTimerOptions {
  onPhaseChange?: (phase: TimerPhase) => void;
  // Seconds TELEOP's countdown stays held at its starting value before it
  // begins counting down. Defaults to 0 (matches the manual — no hold).
  transitionHoldSeconds?: number;
}

interface UseMatchTimerReturn extends MatchTimerState {
  start: () => void;
  reset: () => void;
  // Re-anchors the clock to a known-correct elapsed value (e.g. from a
  // synced VOD's actual playback position) instead of trusting Date.now()
  // extrapolation alone, which can only drift further from reality the
  // longer the match runs.
  sync: (elapsedSeconds: number) => void;
}

export function useMatchTimer({
  onPhaseChange,
  transitionHoldSeconds = 0,
}: UseMatchTimerOptions = {}): UseMatchTimerReturn {
  const [state, setState] = useState<MatchTimerState>({
    phase: "idle",
    elapsed: 0,
    remaining: AUTO_DURATION,
    isRunning: false,
  });

  const startWallRef = useRef<number | null>(null);    // Date.now() at start
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const phaseRef = useRef<TimerPhase>("idle");
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;
  const holdRef = useRef(transitionHoldSeconds);
  holdRef.current = transitionHoldSeconds;

  const tick = useCallback(() => {
    if (startWallRef.current === null) return;

    const cap = MATCH_DURATION + holdRef.current;
    const wallElapsed = Math.min((Date.now() - startWallRef.current) / 1000, cap);
    const elapsed = holdAdjustedElapsed(wallElapsed, holdRef.current);
    const phase = phaseFromElapsed(elapsed);
    const remaining = remainingFor(elapsed, phase);

    if (phase !== phaseRef.current) {
      phaseRef.current = phase;
      onPhaseChangeRef.current?.(phase);
    }

    setState({ phase, elapsed, remaining, isRunning: phase !== "finished" });

    if (phase === "finished" && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      startWallRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (startWallRef.current !== null) return; // already running
    startWallRef.current = Date.now();
    phaseRef.current = "auto";
    onPhaseChangeRef.current?.("auto");
    setState({ phase: "auto", elapsed: 0, remaining: AUTO_DURATION, isRunning: true });
    intervalRef.current = setInterval(tick, 100);
  }, [tick]);

  const sync = useCallback((elapsedSeconds: number) => {
    if (startWallRef.current === null) return; // not running — nothing to correct
    startWallRef.current = Date.now() - elapsedSeconds * 1000;
  }, []);

  const reset = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    startWallRef.current = null;
    phaseRef.current = "idle";
    setState({ phase: "idle", elapsed: 0, remaining: AUTO_DURATION, isRunning: false });
  }, []);

  useEffect(() => () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  return { ...state, start, reset, sync };
}

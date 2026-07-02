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
  remaining: number;  // seconds until match end
  isRunning: boolean;
}

function phaseFromElapsed(elapsed: number): TimerPhase {
  if (elapsed < AUTO_DURATION) return "auto";
  if (elapsed < ENDGAME_START) return "teleop";
  if (elapsed < MATCH_DURATION) return "endgame";
  return "finished";
}

interface UseMatchTimerOptions {
  onPhaseChange?: (phase: TimerPhase) => void;
}

interface UseMatchTimerReturn extends MatchTimerState {
  start: () => void;
  reset: () => void;
}

export function useMatchTimer({ onPhaseChange }: UseMatchTimerOptions = {}): UseMatchTimerReturn {
  const [state, setState] = useState<MatchTimerState>({
    phase: "idle",
    elapsed: 0,
    remaining: MATCH_DURATION,
    isRunning: false,
  });

  const startWallRef = useRef<number | null>(null);    // Date.now() at start
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const phaseRef = useRef<TimerPhase>("idle");
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;

  const tick = useCallback(() => {
    if (startWallRef.current === null) return;

    const elapsed = Math.min((Date.now() - startWallRef.current) / 1000, MATCH_DURATION);
    const remaining = Math.max(MATCH_DURATION - elapsed, 0);
    const phase = phaseFromElapsed(elapsed);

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
    setState({ phase: "auto", elapsed: 0, remaining: MATCH_DURATION, isRunning: true });
    intervalRef.current = setInterval(tick, 100);
  }, [tick]);

  const reset = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    startWallRef.current = null;
    phaseRef.current = "idle";
    setState({ phase: "idle", elapsed: 0, remaining: MATCH_DURATION, isRunning: false });
  }, []);

  useEffect(() => () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  return { ...state, start, reset };
}

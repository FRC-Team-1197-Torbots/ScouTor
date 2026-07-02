import type { TimerPhase } from "../../hooks/useMatchTimer";
import { AUTO_DURATION, ENDGAME_START, MATCH_DURATION } from "../../hooks/useMatchTimer";
import "./MatchTimer.css";

const PHASE_LABELS: Record<TimerPhase, string> = {
  idle: "READY",
  auto: "AUTO",
  teleop: "TELEOP",
  endgame: "ENDGAME",
  finished: "DONE",
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface MatchTimerProps {
  phase: TimerPhase;
  elapsed: number;
  remaining: number;
  isRunning: boolean;
  hasVod: boolean;
  vodStartSeconds: number | null;
  onStart: () => void;
  onReset: () => void;
}

export default function MatchTimer({
  phase,
  elapsed,
  remaining,
  isRunning,
  hasVod,
  vodStartSeconds,
  onStart,
  onReset,
}: MatchTimerProps) {
  const progress = elapsed / MATCH_DURATION;

  return (
    <div className={`match-timer match-timer--${phase}`} aria-live="polite">
      <div className="match-timer-inner">
        <span className="match-timer-phase">{PHASE_LABELS[phase]}</span>

        <span className="match-timer-countdown">
          {phase === "idle" ? formatTime(AUTO_DURATION) : formatTime(remaining)}
        </span>

        <div className="match-timer-actions">
          {phase === "idle" && (
            <button type="button" className="match-timer-start" onClick={onStart}>
              {hasVod ? "▶ START + PLAY VIDEO" : "▶ START MATCH"}
            </button>
          )}
          {(isRunning || phase === "finished") && (
            <button type="button" className="match-timer-reset" onClick={onReset}>
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="match-timer-bar">
        <div
          className="match-timer-bar-fill"
          style={{ width: `${progress * 100}%` }}
          aria-hidden
        />
        {/* Phase boundary markers */}
        <div className="match-timer-mark" style={{ left: `${(AUTO_DURATION / MATCH_DURATION) * 100}%` }} aria-hidden />
        <div className="match-timer-mark" style={{ left: `${(ENDGAME_START / MATCH_DURATION) * 100}%` }} aria-hidden />
      </div>

      {hasVod && phase === "idle" && (
        <p className="match-timer-vod-hint">
          {vodStartSeconds !== null
            ? `START will seek video to ${vodStartSeconds}s and begin the clock`
            : "Enter match start position below, or seek the video manually before pressing START"}
        </p>
      )}
    </div>
  );
}

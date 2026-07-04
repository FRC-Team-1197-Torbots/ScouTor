import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type {
  Alliance,
  AlliancePosition,
  FuelShotValue,
  MatchScoutingRecord,
  MatchTimerPhase,
  ScoringEvent,
} from "../../types/scouting";
import { usePitRecord } from "../../hooks/usePitRecord";
import { loadFuelInputMode, saveFuelInputMode } from "../../utils/fuelInputMode";
import type { FuelInputMode } from "../../utils/fuelInputMode";
import {
  ACTIVE_SEASON,
  DEFAULT_AUTO,
  DEFAULT_TELEOP,
  DEFAULT_ENDGAME,
  PhaseAuto,
  PhaseTeleop,
  PhaseEndgame,
  PreMatchExtra,
} from "../../config/games/active";
import { enqueue, markSynced } from "../../utils/scoutingQueue";
import { submitMatchRecord } from "../../api/scouting";
import { useEvent } from "../../store/EventContext";
import { useMatch } from "../../hooks/useMatch";
import { isCompleted, matchAllianceTeamNumbers, youtubeId } from "../../types/match";
import { useMatchTimer } from "../../hooks/useMatchTimer";
import type { TimerPhase } from "../../hooks/useMatchTimer";
import type { VodControls } from "./MatchVodPlayer";
import PreMatch from "./PreMatch";
import MatchTimer from "./MatchTimer";
import MatchVodPlayer from "./MatchVodPlayer";
import "./MatchScoutingForm.css";

type FormPhase = "pre" | MatchTimerPhase;

// How long TELEOP's clock holds at its starting value before counting down,
// tunable per-scout since there's no manual rule to settle this by — see
// useMatchTimer's transitionHoldSeconds. Persisted locally so it doesn't
// need re-entering every match.
const TRANSITION_HOLD_KEY = "scoutor_transition_hold_seconds";

function loadTransitionHold(): number {
  const raw = Number(localStorage.getItem(TRANSITION_HOLD_KEY));
  return Number.isFinite(raw) && raw >= 0 ? raw : 0;
}

const FORM_PHASES: { id: FormPhase; label: string }[] = [
  { id: "pre", label: "Pre-Match" },
  { id: "auto", label: "Auto" },
  { id: "teleop", label: "Teleop" },
  { id: "endgame", label: "Endgame" },
];

function makeBlankForm() {
  return {
    matchNumber: 1,
    teamNumber: 0,
    alliance: "red" as Alliance,
    alliancePosition: 1 as AlliancePosition,
    scoutName: "",
    auto: DEFAULT_AUTO,
    teleop: DEFAULT_TELEOP,
    endgame: DEFAULT_ENDGAME,
    notes: "",
  };
}

export default function MatchScoutingForm() {
  const { selectedEvent } = useEvent();
  const [formPhase, setFormPhase] = useState<FormPhase>("pre");
  const [form, setForm] = useState(makeBlankForm);
  const [submitted, setSubmitted] = useState(false);
  const [matchStartedAt, setMatchStartedAt] = useState<string | null>(null);
  const [vodStartSeconds, setVodStartSeconds] = useState<number | null>(null);
  const [transitionHoldSeconds, setTransitionHoldSeconds] = useState(loadTransitionHold);
  const [fuelInputMode, setFuelInputMode] = useState<FuelInputMode>(loadFuelInputMode);

  function toggleFuelInputMode() {
    const next: FuelInputMode = fuelInputMode === "fraction" ? "count" : "fraction";
    setFuelInputMode(next);
    saveFuelInputMode(next);
  }

  // The scouted team's pit record, if one exists yet — supplies hopper
  // capacity for the fraction-based fuel input. A team can be match-scouted
  // before it's pit-scouted, so this may be null; callers must fall back to
  // traditional counting rather than assume capacity is known.
  const { record: pitRecord } = usePitRecord(selectedEvent?.key ?? null, form.teamNumber || null);
  const hopperCapacity = (() => {
    const raw = pitRecord?.pit?.hopper_capacity;
    return typeof raw === "number" && raw > 0 ? raw : null;
  })();

  // Timeline accumulates in a ref — no re-render needed per event
  const timelineRef = useRef<ScoringEvent[]>([]);

  // Match schedule — shared by the VOD lookup and the pre-match team picker
  // so both draw from a single fetch instead of hitting the API twice.
  const { match: scheduledMatch, loading: matchLoading } = useMatch(
    selectedEvent?.key ?? null,
    form.matchNumber
  );
  const vod = {
    youtubeId: scheduledMatch ? youtubeId(scheduledMatch) : null,
    isCompleted: scheduledMatch ? isCompleted(scheduledMatch) : false,
    loading: matchLoading,
  };
  // Ordered per-alliance rosters (driver-station order), or null if the
  // schedule isn't known yet — lets PreMatch filter the team picker down
  // to the chosen alliance and auto-derive driver-station position.
  const scheduledAlliances = scheduledMatch?.alliances
    ? {
        red: matchAllianceTeamNumbers(scheduledMatch, "red"),
        blue: matchAllianceTeamNumbers(scheduledMatch, "blue"),
      }
    : null;
  const vodControlsRef = useRef<VodControls | null>(null);

  // Timer — auto-advances form phase when a match phase begins
  const handlePhaseChange = useCallback((timerPhase: TimerPhase) => {
    if (timerPhase === "auto" || timerPhase === "teleop" || timerPhase === "endgame") {
      setFormPhase(timerPhase);
    }
  }, []);

  const timer = useMatchTimer({ onPhaseChange: handlePhaseChange, transitionHoldSeconds });

  function changeTransitionHold(seconds: number) {
    const clamped = Math.max(0, seconds);
    setTransitionHoldSeconds(clamped);
    localStorage.setItem(TRANSITION_HOLD_KEY, String(clamped));
  }

  // The video and our clock are two independent clocks with nothing keeping
  // them in lockstep — buffering after a seek, tab throttling, or a playback
  // rate that isn't exactly 1x will all make them drift apart, and the drift
  // only grows the longer the match runs. Resync against the video's real
  // position periodically instead of trusting Date.now() extrapolation alone.
  useEffect(() => {
    if (!vod.youtubeId || !timer.isRunning) return;

    const baseOffset = vodStartSeconds ?? 0;
    // getCurrentTime() can briefly report the same value on consecutive
    // polls (reporting lag inside the IFrame API, not an actual pause in
    // the video). Syncing to a reading that hasn't advanced would yank our
    // clock backward in time every 200ms, holding it dead flat for however
    // long the stale reading persists. Only correct against readings that
    // are actually moving forward — otherwise trust our own clock, which
    // ticks smoothly on its own between polls regardless.
    let lastVideoTime: number | null = null;

    const id = setInterval(() => {
      const videoTime = vodControlsRef.current?.getCurrentTime();
      if (videoTime == null) return;
      if (lastVideoTime !== null && videoTime <= lastVideoTime) return;
      lastVideoTime = videoTime;

      timer.sync(Math.max(0, videoTime - baseOffset));
    }, 200);

    return () => clearInterval(id);
  }, [vod.youtubeId, timer.isRunning, timer.sync, vodStartSeconds]);

  function handleStart() {
    const startedAt = new Date().toISOString();
    setMatchStartedAt(startedAt);
    timer.start();
    if (vodStartSeconds !== null) {
      vodControlsRef.current?.seekTo(vodStartSeconds);
    }
    vodControlsRef.current?.play();
    setFormPhase("auto");
  }

  function handleReset() {
    timer.reset();
    vodControlsRef.current?.pause();
    setMatchStartedAt(null);
    timelineRef.current = [];
  }

  // Build event logger for the current timer phase and elapsed time
  const activeTimerPhase: MatchTimerPhase | null =
    timer.phase === "auto" || timer.phase === "teleop" || timer.phase === "endgame"
      ? timer.phase
      : null;

  function makeLogger(phase: MatchTimerPhase) {
    return (type: string, value?: number | string | FuelShotValue) => {
      timelineRef.current.push({ type, timestamp: timer.elapsed, phase, value });
    };
  }

  function setTopLevel(field: string, value: unknown) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function submit() {
    if (!selectedEvent) return;

    const record: MatchScoutingRecord = {
      eventKey: selectedEvent.key,
      matchNumber: form.matchNumber,
      teamNumber: form.teamNumber,
      alliance: form.alliance,
      alliancePosition: form.alliancePosition,
      scoutName: form.scoutName,
      timestamp: new Date().toISOString(),
      source: "human",
      confidence: 1,
      season: ACTIVE_SEASON,
      auto: form.auto,
      teleop: form.teleop,
      endgame: form.endgame,
      notes: form.notes,
      timeline: [...timelineRef.current],
      matchStartedAt,
    };

    const queued = enqueue(record);
    setSubmitted(true);

    if (navigator.onLine) {
      submitMatchRecord(record)
        .then(() => markSynced(queued.id))
        .catch(() => {/* will sync later */});
    }
  }

  function reset() {
    handleReset();
    setForm(makeBlankForm());
    setFormPhase("pre");
    setSubmitted(false);
    setVodStartSeconds(null);
  }

  if (submitted) {
    return (
      <div className="msf-submitted">
        <div className="msf-submitted-icon">✓</div>
        <p className="msf-submitted-title">Match saved</p>
        <p className="msf-submitted-sub">
          Queued locally — syncs automatically if you have a connection.
          {timelineRef.current.length > 0 && (
            <> · {timelineRef.current.length} events logged</>
          )}
        </p>
        <p className="msf-submitted-sub">
          No signal? <Link to="/sync">Hand it to another scout's phone to sync</Link>.
        </p>
        <button className="msf-btn msf-btn--primary" onClick={reset}>
          Scout Next Match
        </button>
      </div>
    );
  }

  const currentIndex = FORM_PHASES.findIndex((p) => p.id === formPhase);
  const matchLabel = form.matchNumber
    ? `Qual ${form.matchNumber} — ${selectedEvent?.name ?? ""}`
    : "";

  const hasVod = !!vod.youtubeId;

  return (
    <div className={`msf ${hasVod ? "msf--split" : ""}`}>
      {/* Match timer — always visible once a match is set up */}
      {selectedEvent && (
        <MatchTimer
          phase={timer.phase}
          elapsed={timer.elapsed}
          remaining={timer.remaining}
          isRunning={timer.isRunning}
          hasVod={hasVod}
          vodStartSeconds={vodStartSeconds}
          onStart={handleStart}
          onReset={handleReset}
        />
      )}

      {/* Auto→Teleop hold configures the match timer itself, not VOD playback
          — a scout without a VOD still needs to tune it before starting the
          clock, so it can't live gated behind vod.youtubeId. */}
      {selectedEvent && !timer.isRunning && timer.phase === "idle" && (
        <div className="msf-vod-offset">
          <label className="msf-vod-offset-label" htmlFor="transition-hold">
            Auto→Teleop hold
          </label>
          <input
            id="transition-hold"
            type="number"
            className="msf-vod-offset-input"
            min={0}
            step={1}
            placeholder="0"
            value={transitionHoldSeconds || ""}
            onChange={(e) => changeTransitionHold(Number(e.target.value) || 0)}
          />
          <span className="msf-vod-offset-unit">s before Teleop counts down</span>
        </div>
      )}

      {vod.isCompleted && !vod.youtubeId && !vod.loading && form.matchNumber >= 1 && (
        <div className="msf-post-match-banner">
          Match already played — no VOD available yet
        </div>
      )}

      {/* On tablet/desktop, with a VOD available, the video and the form
          sit side by side instead of stacking — no reason to waste the
          screen width watching the robot in a phone-sized column. */}
      <div className={`msf-content ${hasVod ? "msf-content--split" : ""}`}>
        {vod.youtubeId && (
          <div className="msf-vod-pane">
            <div className="msf-vod">
              <MatchVodPlayer
                youtubeId={vod.youtubeId}
                matchLabel={matchLabel}
                controlsRef={vodControlsRef}
              />
              {!timer.isRunning && timer.phase === "idle" && (
                <div className="msf-vod-offset">
                  <label className="msf-vod-offset-label" htmlFor="vod-start">
                    Match starts at
                  </label>
                  <input
                    id="vod-start"
                    type="number"
                    className="msf-vod-offset-input"
                    min={0}
                    step={1}
                    placeholder="—"
                    value={vodStartSeconds ?? ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      setVodStartSeconds(v === "" ? null : Math.max(0, Number(v)));
                    }}
                  />
                  <span className="msf-vod-offset-unit">s into video</span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="msf-form-pane">
          <nav className="msf-tabs" aria-label="Match phases">
            {FORM_PHASES.map(({ id, label }, i) => (
              <button
                key={id}
                type="button"
                className={`msf-tab ${formPhase === id ? "active" : ""} ${i < currentIndex ? "done" : ""}`}
                onClick={() => setFormPhase(id)}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="msf-body">
            {formPhase === "pre" && (
              <>
                <PreMatch
                  matchNumber={form.matchNumber}
                  teamNumber={form.teamNumber}
                  alliance={form.alliance}
                  alliancePosition={form.alliancePosition}
                  scoutName={form.scoutName}
                  scheduledAlliances={scheduledAlliances}
                  onChange={setTopLevel}
                />
                <PreMatchExtra
                  data={form.auto}
                  alliance={form.alliance}
                  onChange={(auto) => setForm((f) => ({ ...f, auto }))}
                />
              </>
            )}
            {formPhase === "auto" && (
              <PhaseAuto
                data={form.auto}
                onChange={(auto) => setForm((f) => ({ ...f, auto }))}
                onLog={activeTimerPhase === "auto" ? makeLogger("auto") : undefined}
                alliance={form.alliance}
                hopperCapacity={hopperCapacity}
                fuelInputMode={fuelInputMode}
                onToggleFuelInputMode={toggleFuelInputMode}
              />
            )}
            {formPhase === "teleop" && (
              <PhaseTeleop
                data={form.teleop}
                onChange={(teleop) => setForm((f) => ({ ...f, teleop }))}
                onLog={activeTimerPhase === "teleop" ? makeLogger("teleop") : undefined}
                alliance={form.alliance}
                hopperCapacity={hopperCapacity}
                fuelInputMode={fuelInputMode}
                onToggleFuelInputMode={toggleFuelInputMode}
              />
            )}
            {formPhase === "endgame" && (
              <PhaseEndgame
                data={form.endgame}
                onChange={(endgame) => setForm((f) => ({ ...f, endgame }))}
                onLog={activeTimerPhase === "endgame" ? makeLogger("endgame") : undefined}
              />
            )}

            {formPhase === "endgame" && (
              <div className="msf-notes">
                <label className="msf-notes-label" htmlFor="notes">
                  Notes
                </label>
                <textarea
                  id="notes"
                  className="msf-notes-input"
                  value={form.notes}
                  onChange={(e) => setTopLevel("notes", e.target.value)}
                  placeholder="Observations, penalties, robot behavior..."
                  rows={3}
                />
              </div>
            )}
          </div>

          <div className="msf-footer">
            {currentIndex > 0 && (
              <button
                type="button"
                className="msf-btn msf-btn--ghost"
                onClick={() => setFormPhase(FORM_PHASES[currentIndex - 1].id)}
              >
                Back
              </button>
            )}
            {currentIndex < FORM_PHASES.length - 1 ? (
              <button
                type="button"
                className="msf-btn msf-btn--primary"
                onClick={() => setFormPhase(FORM_PHASES[currentIndex + 1].id)}
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                className="msf-btn msf-btn--submit"
                onClick={submit}
                disabled={!selectedEvent || !form.matchNumber || !form.teamNumber || !form.scoutName}
              >
                Submit Match
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

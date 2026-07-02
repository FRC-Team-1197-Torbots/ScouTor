import { useState } from "react";
import type {
  Alliance,
  AlliancePosition,
  Auto2026,
  Teleop2026,
  Endgame2026,
  MatchScoutingRecord,
} from "../../types/scouting";
import { enqueue, markSynced } from "../../utils/scoutingQueue";
import { submitMatchRecord } from "../../api/scouting";
import { useEvent } from "../../store/EventContext";
import { useMatchVod } from "../../hooks/useMatchVod";
import PreMatch from "./PreMatch";
import PhaseAuto from "./PhaseAuto";
import PhaseTeleop from "./PhaseTeleop";
import PhaseEndgame from "./PhaseEndgame";
import MatchVodPlayer from "./MatchVodPlayer";
import "./MatchScoutingForm.css";

type Phase = "pre" | "auto" | "teleop" | "endgame";

const PHASES: { id: Phase; label: string }[] = [
  { id: "pre", label: "Pre-Match" },
  { id: "auto", label: "Auto" },
  { id: "teleop", label: "Teleop" },
  { id: "endgame", label: "Endgame" },
];

const DEFAULT_AUTO: Auto2026 = { mobility: false, fuelScored: 0, level1Climb: false };
const DEFAULT_TELEOP: Teleop2026 = { fuelScored: 0, playedDefense: false, wasDisabled: false };
const DEFAULT_ENDGAME: Endgame2026 = { climbResult: "none" };

function makeBlankForm() {
  return {
    matchNumber: 0,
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
  const [phase, setPhase] = useState<Phase>("pre");
  const [form, setForm] = useState(makeBlankForm);
  const [submitted, setSubmitted] = useState(false);

  const vod = useMatchVod(selectedEvent?.key ?? null, form.matchNumber);

  const currentIndex = PHASES.findIndex((p) => p.id === phase);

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
      season: 2026,
      auto: form.auto,
      teleop: form.teleop,
      endgame: form.endgame,
      notes: form.notes,
    };

    const queued = enqueue(record);
    setSubmitted(true);

    // Opportunistic sync — fire-and-forget; data is safe in queue regardless.
    if (navigator.onLine) {
      submitMatchRecord(record)
        .then(() => markSynced(queued.id))
        .catch(() => {/* will sync later */});
    }
  }

  function reset() {
    setForm(makeBlankForm());
    setPhase("pre");
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <div className="msf-submitted">
        <div className="msf-submitted-icon">✓</div>
        <p className="msf-submitted-title">Match saved</p>
        <p className="msf-submitted-sub">Queued locally — will sync when connected.</p>
        <button className="msf-btn msf-btn--primary" onClick={reset}>
          Scout Next Match
        </button>
      </div>
    );
  }

  const matchLabel = form.matchNumber
    ? `Qual ${form.matchNumber} — ${selectedEvent?.name ?? ""}`
    : "";

  return (
    <div className="msf">
      {/* VOD player — shown when match is completed and YouTube video is available */}
      {vod.youtubeId && (
        <div className="msf-vod">
          <MatchVodPlayer youtubeId={vod.youtubeId} matchLabel={matchLabel} />
        </div>
      )}

      {/* Post-match indicator when completed but no VOD yet */}
      {vod.isCompleted && !vod.youtubeId && !vod.loading && form.matchNumber >= 1 && (
        <div className="msf-post-match-banner">
          Match already played — no VOD available yet
        </div>
      )}

      <nav className="msf-tabs" aria-label="Match phases">
        {PHASES.map(({ id, label }, i) => (
          <button
            key={id}
            type="button"
            className={`msf-tab ${phase === id ? "active" : ""} ${i < currentIndex ? "done" : ""}`}
            onClick={() => setPhase(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="msf-body">
        {phase === "pre" && (
          <PreMatch
            matchNumber={form.matchNumber}
            teamNumber={form.teamNumber}
            alliance={form.alliance}
            alliancePosition={form.alliancePosition}
            scoutName={form.scoutName}
            onChange={setTopLevel}
          />
        )}
        {phase === "auto" && (
          <PhaseAuto
            data={form.auto}
            onChange={(auto) => setForm((f) => ({ ...f, auto }))}
          />
        )}
        {phase === "teleop" && (
          <PhaseTeleop
            data={form.teleop}
            onChange={(teleop) => setForm((f) => ({ ...f, teleop }))}
          />
        )}
        {phase === "endgame" && (
          <PhaseEndgame
            data={form.endgame}
            onChange={(endgame) => setForm((f) => ({ ...f, endgame }))}
          />
        )}

        {phase === "endgame" && (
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
            onClick={() => setPhase(PHASES[currentIndex - 1].id)}
          >
            Back
          </button>
        )}
        {currentIndex < PHASES.length - 1 ? (
          <button
            type="button"
            className="msf-btn msf-btn--primary"
            onClick={() => setPhase(PHASES[currentIndex + 1].id)}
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
  );
}

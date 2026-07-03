import { useId, useState } from "react";
import { useEvent } from "../../store/EventContext";
import { useEventTeams } from "../../hooks/useEventTeams";
import { usePitSyncQueue } from "../../hooks/usePitSyncQueue";
import { ACTIVE_SEASON, DEFAULT_PIT, PitFields } from "../../config/games/active";
import { enqueue, markSynced } from "../../utils/pitScoutingQueue";
import { submitPitRecord } from "../../api/pitScouting";
import type { PitScoutingRecord } from "../../types/pitScouting";
import PitPhotoCapture from "./PitPhotoCapture";
import "./PitScoutingForm.css";

function makeBlankForm() {
  return {
    teamNumber: 0,
    scoutName: "",
    pit: DEFAULT_PIT,
  };
}

export default function PitScoutingForm() {
  const { selectedEvent } = useEvent();
  const { teams, loading } = useEventTeams(selectedEvent?.year ?? null, selectedEvent?.key ?? null);
  const { pending, syncPending } = usePitSyncQueue();

  const [form, setForm] = useState(makeBlankForm);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const teamSelectId = useId();
  const scoutNameId = useId();

  function set<K extends keyof ReturnType<typeof makeBlankForm>>(
    key: K,
    value: ReturnType<typeof makeBlankForm>[K]
  ) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit() {
    if (!selectedEvent || !form.teamNumber || !form.scoutName) return;

    const record: PitScoutingRecord = {
      clientId: crypto.randomUUID(),
      eventKey: selectedEvent.key,
      teamNumber: form.teamNumber,
      scoutName: form.scoutName,
      timestamp: new Date().toISOString(),
      source: "human",
      confidence: 1,
      season: ACTIVE_SEASON,
      pit: form.pit,
    };

    const queued = await enqueue(record, photo);
    setSubmitted(true);

    if (navigator.onLine) {
      submitPitRecord(record, photo)
        .then(() => markSynced(queued.id))
        .catch(() => {/* still queued locally — the online listener retries later */});
    }
  }

  function reset() {
    setForm(makeBlankForm());
    setPhoto(null);
    setSubmitted(false);
  }

  const pendingPhotos = pending.length;

  if (submitted) {
    return (
      <div className="psf-submitted">
        <div className="psf-submitted-icon">✓</div>
        <p className="psf-submitted-title">Pit record saved</p>
        <p className="psf-submitted-sub">
          Queued locally — syncs automatically once this device reaches the backend.
        </p>
        <button type="button" className="psf-btn psf-btn--primary" onClick={reset}>
          Scout Next Robot
        </button>
      </div>
    );
  }

  return (
    <div className="psf">
      {pendingPhotos > 0 && (
        <div className="psf-pending-banner">
          {pendingPhotos} pit record{pendingPhotos === 1 ? "" : "s"} not yet synced.
          <button type="button" className="psf-pending-retry" onClick={() => syncPending()}>
            Retry now
          </button>
        </div>
      )}

      <div className="psf-body">
        <div className="field-group">
          <label className="field-label" htmlFor={teamSelectId}>
            Team #
          </label>
          {selectedEvent ? (
            <select
              id={teamSelectId}
              className="field-input"
              value={form.teamNumber || ""}
              disabled={loading}
              onChange={(e) => set("teamNumber", parseInt(e.target.value))}
            >
              <option value="" disabled>
                {loading ? "Loading teams…" : "Select a team"}
              </option>
              {teams.map((team) => (
                <option key={team.key} value={team.teamNumber}>
                  {team.teamNumber}
                  {team.nickname ? ` — ${team.nickname}` : ""}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={teamSelectId}
              className="field-input"
              type="number"
              min={1}
              inputMode="numeric"
              placeholder="1234"
              value={form.teamNumber || ""}
              onChange={(e) => set("teamNumber", parseInt(e.target.value) || 0)}
            />
          )}
        </div>

        <PitPhotoCapture photo={photo} onChange={setPhoto} />

        <PitFields data={form.pit} onChange={(pit) => set("pit", pit)} />

        <div className="field-group">
          <label className="field-label" htmlFor={scoutNameId}>
            Scout Name
          </label>
          <input
            id={scoutNameId}
            className="field-input"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            value={form.scoutName}
            onChange={(e) => set("scoutName", e.target.value)}
          />
        </div>
      </div>

      <div className="psf-footer">
        <button
          type="button"
          className="psf-btn psf-btn--submit"
          disabled={!selectedEvent || !form.teamNumber || !form.scoutName}
          onClick={submit}
        >
          Save Pit Record
        </button>
      </div>
    </div>
  );
}

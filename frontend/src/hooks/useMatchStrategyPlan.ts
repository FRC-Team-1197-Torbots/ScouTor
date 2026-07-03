import { useEffect, useState } from "react";
import type { RobotPosition } from "../types/matchStrategy";
import { fetchMatchStrategyPlan, saveMatchStrategyPlan } from "../api/matchStrategy";

interface State {
  robotPositions: RobotPosition[];
  notes: string;
  loading: boolean;
  saving: boolean;
  error: string | null;
  dirty: boolean;
  setRobotPositions: (positions: RobotPosition[]) => void;
  setNotes: (notes: string) => void;
  save: () => Promise<void>;
}

// Loads the persisted plan for one match, tracking local edits separately
// from the last-saved state until the strategist explicitly clicks Save —
// dragging 6 boxes must never fire a network write per pixel of movement.
//
// Deliberately has no concept of "default" positions: `robotPositions` here
// is exactly what the server has saved (possibly empty, if nothing has been
// saved yet). Falling back to a roster-derived default layout is the
// caller's job — the caller knows the alliance roster, which loads on its
// own async timeline that has nothing to do with this hook's fetch, so
// baking a default in here would risk capturing a stale (pre-roster-load)
// default in this effect's closure and never re-applying it once the
// roster arrives.
export function useMatchStrategyPlan(matchKey: string | null, eventKey: string | null): State {
  const [robotPositions, setRobotPositions] = useState<RobotPosition[]>([]);
  const [notes, setNotes] = useState("");
  // Starts true: on first mount `eventKey` is typically still null (it comes
  // from a separate, slightly later-resolving fetch in the caller — see the
  // module doc above), and that transient window must read as "loading," not
  // as "loaded with nothing," or a fast user edit during it can be silently
  // clobbered once the real fetch resolves a moment later.
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!matchKey || !eventKey) {
      setRobotPositions([]);
      setNotes("");
      setDirty(false);
      // Still loading if a match is selected but its eventKey hasn't
      // resolved yet (the transient window above) — only report "not
      // loading" when there's genuinely no match to load at all.
      setLoading(!!matchKey);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchMatchStrategyPlan(matchKey, eventKey)
      .then((plan) => {
        if (cancelled) return;
        setRobotPositions(plan.robotPositions);
        setNotes(plan.notes);
        setDirty(false);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError((err as Error).message);
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [matchKey, eventKey]);

  function updatePositions(positions: RobotPosition[]) {
    setRobotPositions(positions);
    setDirty(true);
  }

  function updateNotes(next: string) {
    setNotes(next);
    setDirty(true);
  }

  async function save() {
    if (!matchKey || !eventKey) return;
    setSaving(true);
    setError(null);
    try {
      const plan = await saveMatchStrategyPlan(matchKey, eventKey, robotPositions, notes);
      setRobotPositions(plan.robotPositions);
      setNotes(plan.notes);
      setDirty(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return {
    robotPositions,
    notes,
    loading,
    saving,
    error,
    dirty,
    setRobotPositions: updatePositions,
    setNotes: updateNotes,
    save,
  };
}

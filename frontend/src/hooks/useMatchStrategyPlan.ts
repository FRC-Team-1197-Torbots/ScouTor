import { useEffect, useState } from "react";
import type { MatchPhase, RobotPosition } from "../types/matchStrategy";
import { fetchMatchStrategyPlan, saveMatchStrategyPlan } from "../api/matchStrategy";

interface Phases {
  auto: RobotPosition[];
  teleop: RobotPosition[];
  endgame: RobotPosition[];
}

interface State {
  phases: Phases;
  notes: string;
  loading: boolean;
  saving: boolean;
  error: string | null;
  dirty: boolean;
  setPhasePositions: (phase: MatchPhase, positions: RobotPosition[]) => void;
  setNotes: (notes: string) => void;
  save: () => Promise<void>;
}

const EMPTY_PHASES: Phases = { auto: [], teleop: [], endgame: [] };

// Loads the persisted plan for one match, tracking local edits separately
// from the last-saved state until the strategist explicitly clicks Save —
// dragging/drawing on 3 boards must never fire a network write per pixel of
// movement. One shared dirty flag and Save spans all three phases plus
// notes, per ADR-0016 (the plan is still saved as a whole, not per phase).
//
// Deliberately has no concept of "default" positions: each phase's array
// here is exactly what the server has saved (possibly empty). Falling back
// to a roster-derived default layout is the caller's job — see
// useMatchStrategyPlan's ADR-0013 predecessor for why that default can't
// safely live in this hook's effect closure.
export function useMatchStrategyPlan(matchKey: string | null, eventKey: string | null): State {
  const [phases, setPhases] = useState<Phases>(EMPTY_PHASES);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!matchKey || !eventKey) {
      setPhases(EMPTY_PHASES);
      setNotes("");
      setDirty(false);
      setLoading(!!matchKey);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchMatchStrategyPlan(matchKey, eventKey)
      .then((plan) => {
        if (cancelled) return;
        setPhases({ auto: plan.auto, teleop: plan.teleop, endgame: plan.endgame });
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

  function setPhasePositions(phase: MatchPhase, positions: RobotPosition[]) {
    setPhases((p) => ({ ...p, [phase]: positions }));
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
      const plan = await saveMatchStrategyPlan(matchKey, eventKey, phases, notes);
      setPhases({ auto: plan.auto, teleop: plan.teleop, endgame: plan.endgame });
      setNotes(plan.notes);
      setDirty(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return {
    phases,
    notes,
    loading,
    saving,
    error,
    dirty,
    setPhasePositions,
    setNotes: updateNotes,
    save,
  };
}

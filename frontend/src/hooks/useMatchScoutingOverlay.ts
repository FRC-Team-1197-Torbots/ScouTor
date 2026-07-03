import { useEffect, useState } from "react";
import type { MatchScoutingOverlay } from "../types/matchOverlay";
import { fetchMatchScoutingOverlay } from "../api/scoutingAnalysis";

interface State {
  overlay: MatchScoutingOverlay | null;
  loading: boolean;
  error: string | null;
}

export function useMatchScoutingOverlay(
  eventKey: string | null,
  matchNumber: number | null,
): State {
  const [state, setState] = useState<State>({ overlay: null, loading: false, error: null });

  useEffect(() => {
    if (!eventKey || !matchNumber) {
      setState({ overlay: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    fetchMatchScoutingOverlay(eventKey, matchNumber)
      .then((overlay) => {
        if (!cancelled) setState({ overlay, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setState({ overlay: null, loading: false, error: (err as Error).message });
      });

    return () => { cancelled = true; };
  }, [eventKey, matchNumber]);

  return state;
}

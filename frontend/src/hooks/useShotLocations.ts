import { useEffect, useState } from "react";
import type { ShotLocation } from "../types/shotLocations";
import { fetchShotLocations } from "../api/scoutingAnalysis";

interface State {
  locations: ShotLocation[];
  loading: boolean;
  error: string | null;
}

export function useShotLocations(eventKey: string | null, teamNumber: number | null): State {
  const [state, setState] = useState<State>({ locations: [], loading: false, error: null });

  useEffect(() => {
    if (!eventKey || !teamNumber) {
      setState({ locations: [], loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    fetchShotLocations(eventKey, teamNumber)
      .then((locations) => {
        if (!cancelled) setState({ locations, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setState({ locations: [], loading: false, error: (err as Error).message });
      });

    return () => { cancelled = true; };
  }, [eventKey, teamNumber]);

  return state;
}

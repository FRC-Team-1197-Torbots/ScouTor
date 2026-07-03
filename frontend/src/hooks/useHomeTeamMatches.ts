import { useEffect, useState } from "react";
import type { FRCMatch } from "../types/match";
import { fetchTeamMatches } from "../api/events";

const HOME_TEAM_NUMBER = parseInt(import.meta.env.VITE_HOME_TEAM ?? "1197", 10);

interface State {
  matches: FRCMatch[];
  loading: boolean;
  error: string | null;
}

export function useHomeTeamMatches(year: number | null, eventKey: string | null): State {
  const [state, setState] = useState<State>({ matches: [], loading: false, error: null });

  useEffect(() => {
    if (!year || !eventKey) {
      setState({ matches: [], loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    fetchTeamMatches(year, eventKey, HOME_TEAM_NUMBER)
      .then((matches) => {
        if (!cancelled) setState({ matches, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setState({ matches: [], loading: false, error: (err as Error).message });
      });

    return () => { cancelled = true; };
  }, [year, eventKey]);

  return state;
}

export { HOME_TEAM_NUMBER };

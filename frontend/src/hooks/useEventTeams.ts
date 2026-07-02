import { useEffect, useState } from "react";
import type { FRCTeam } from "../types/team";
import { fetchTeamsByEvent } from "../api/teams";

interface State {
  teams: FRCTeam[];
  loading: boolean;
  error: string | null;
}

export function useEventTeams(year: number | null, eventKey: string | null): State {
  const [state, setState] = useState<State>({ teams: [], loading: false, error: null });

  useEffect(() => {
    if (!year || !eventKey) {
      setState({ teams: [], loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    fetchTeamsByEvent(year, eventKey)
      .then((teams) => {
        if (!cancelled) setState({ teams, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setState({ teams: [], loading: false, error: (err as Error).message });
      });

    return () => { cancelled = true; };
  }, [year, eventKey]);

  return state;
}

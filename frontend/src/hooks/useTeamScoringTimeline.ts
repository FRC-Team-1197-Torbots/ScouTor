import { useEffect, useState } from "react";
import type { TeamScoringTimeline } from "../types/teamScoring";
import { fetchTeamScoringTimeline } from "../api/scoutingAnalysis";

interface State {
  timeline: TeamScoringTimeline | null;
  loading: boolean;
  error: string | null;
}

export function useTeamScoringTimeline(eventKey: string | null, teamNumber: number | null): State {
  const [state, setState] = useState<State>({ timeline: null, loading: false, error: null });

  useEffect(() => {
    if (!eventKey || !teamNumber) {
      setState({ timeline: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    fetchTeamScoringTimeline(eventKey, teamNumber)
      .then((timeline) => {
        if (!cancelled) setState({ timeline, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setState({ timeline: null, loading: false, error: (err as Error).message });
      });

    return () => { cancelled = true; };
  }, [eventKey, teamNumber]);

  return state;
}

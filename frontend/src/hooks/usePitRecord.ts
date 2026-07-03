import { useEffect, useState } from "react";
import type { PitSubmitResponse } from "../api/pitScouting";
import { fetchPitRecords } from "../api/pitScouting";

interface State {
  record: PitSubmitResponse | null;
  loading: boolean;
}

// One team's pit-scouting record at an event, or null if not yet pit-scouted.
export function usePitRecord(eventKey: string | null, teamNumber: number | null): State {
  const [state, setState] = useState<State>({ record: null, loading: false });

  useEffect(() => {
    if (!eventKey || !teamNumber) {
      setState({ record: null, loading: false });
      return;
    }

    let cancelled = false;
    setState({ record: null, loading: true });

    fetchPitRecords(eventKey, teamNumber)
      .then((records) => {
        if (!cancelled) setState({ record: records[0] ?? null, loading: false });
      })
      .catch(() => {
        if (!cancelled) setState({ record: null, loading: false });
      });

    return () => { cancelled = true; };
  }, [eventKey, teamNumber]);

  return state;
}

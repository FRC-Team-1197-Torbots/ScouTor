import { useEffect, useRef, useState } from "react";
import { fetchMatch } from "../api/matches";
import type { FRCMatch } from "../types/match";

interface MatchState {
  match: FRCMatch | null;
  loading: boolean;
}

// Fetches the qualification match for a given event/match number. Debounced
// so rapid match-number typing (e.g. a scout mid-edit) doesn't hammer the
// API, except for the first lookup which resolves immediately.
export function useMatch(eventKey: string | null, matchNumber: number): MatchState {
  const [state, setState] = useState<MatchState>({ match: null, loading: false });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasFetchedRef = useRef(false);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setState({ match: null, loading: false });

    if (!eventKey || matchNumber < 1) return;

    const load = () => {
      const matchKey = `${eventKey}_qm${matchNumber}`;
      let cancelled = false;

      setState((s) => ({ ...s, loading: true }));
      fetchMatch(matchKey)
        .then((match) => {
          if (cancelled) return;
          setState({ match, loading: false });
        })
        .catch(() => {
          if (!cancelled) setState({ match: null, loading: false });
        });

      return () => { cancelled = true; };
    };

    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      const cancel = load();
      return cancel;
    }

    let cancel: (() => void) | undefined;
    timerRef.current = setTimeout(() => {
      cancel = load();
    }, 600);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      cancel?.();
    };
  }, [eventKey, matchNumber]);

  return state;
}

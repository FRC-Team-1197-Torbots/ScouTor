import { useEffect, useRef, useState } from "react";
import { fetchMatch } from "../api/matches";
import { isCompleted, youtubeId } from "../types/match";

interface MatchVodState {
  youtubeId: string | null;
  isCompleted: boolean;
  loading: boolean;
}

export function useMatchVod(
  eventKey: string | null,
  matchNumber: number
): MatchVodState {
  const [state, setState] = useState<MatchVodState>({
    youtubeId: null,
    isCompleted: false,
    loading: false,
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tracks whether we've ever fetched a VOD yet — the first lookup for
  // whatever match number the form loads with shouldn't wait behind the
  // typing debounce, since there's no rapid input to protect against yet.
  const hasFetchedRef = useRef(false);

  useEffect(() => {
    // Clear previous timer and reset state when inputs change
    if (timerRef.current) clearTimeout(timerRef.current);
    setState({ youtubeId: null, isCompleted: false, loading: false });

    if (!eventKey || matchNumber < 1) return;

    const load = () => {
      const matchKey = `${eventKey}_qm${matchNumber}`;
      let cancelled = false;

      setState((s) => ({ ...s, loading: true }));
      fetchMatch(matchKey)
        .then((match) => {
          if (cancelled) return;
          setState({
            youtubeId: youtubeId(match),
            isCompleted: isCompleted(match),
            loading: false,
          });
        })
        .catch(() => {
          if (!cancelled)
            setState({ youtubeId: null, isCompleted: false, loading: false });
        });

      return () => { cancelled = true; };
    };

    if (!hasFetchedRef.current) {
      hasFetchedRef.current = true;
      const cancel = load();
      return cancel;
    }

    // Debounce so rapid match-number typing doesn't hammer the API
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

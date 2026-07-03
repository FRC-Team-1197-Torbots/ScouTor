import { useCallback, useEffect, useState } from "react";
import type { Scout } from "../types/scout";
import { fetchScouts, registerScout } from "../api/scouts";

interface State {
  scouts: Scout[];
  loading: boolean;
  error: string | null;
}

// Global roster (not event-scoped, see docs/adr/0011) — fetched once per
// mount. Small table (tens of names), no pagination needed.
export function useScouts() {
  const [state, setState] = useState<State>({ scouts: [], loading: true, error: null });

  const refresh = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    fetchScouts()
      .then((scouts) => setState({ scouts, loading: false, error: null }))
      .catch((err: unknown) =>
        setState((s) => ({ ...s, loading: false, error: (err as Error).message }))
      );
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const register = useCallback(async (name: string): Promise<Scout> => {
    const scout = await registerScout(name);
    setState((s) =>
      s.scouts.some((existing) => existing.id === scout.id)
        ? s
        : { ...s, scouts: [...s.scouts, scout].sort((a, b) => a.name.localeCompare(b.name)) }
    );
    return scout;
  }, []);

  return { ...state, refresh, register };
}

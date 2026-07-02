import { useCallback, useEffect, useState } from "react";
import type { AllianceSlot, RankingEntry, Scenario, ScenarioMethod } from "../types/allianceSim";
import {
  deleteScenario,
  fetchScenarios,
  generateScenario,
  saveScenario,
} from "../api/allianceSim";

interface State {
  rankings: RankingEntry[];
  alliances: AllianceSlot[];
  scenarios: Scenario[];
  loading: boolean;
  error: string | null;
  method: ScenarioMethod;
}

const INITIAL_STATE: State = {
  rankings: [],
  alliances: [],
  scenarios: [],
  loading: false,
  error: null,
  method: "auto",
};

export function useAllianceSim(eventKey: string | null) {
  const [state, setState] = useState<State>(INITIAL_STATE);

  const loadScenarios = useCallback(async () => {
    if (!eventKey) return;
    try {
      const scenarios = await fetchScenarios(eventKey);
      setState((s) => ({ ...s, scenarios }));
    } catch (err) {
      setState((s) => ({ ...s, error: (err as Error).message }));
    }
  }, [eventKey]);

  useEffect(() => {
    setState(INITIAL_STATE);
    if (eventKey) loadScenarios();
  }, [eventKey, loadScenarios]);

  const generate = useCallback(
    async (numAlliances = 8, picksPerAlliance = 2) => {
      if (!eventKey) return;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const result = await generateScenario(eventKey, numAlliances, picksPerAlliance);
        setState((s) => ({
          ...s,
          rankings: result.rankings,
          alliances: result.alliances,
          method: "auto",
          loading: false,
        }));
      } catch (err) {
        setState((s) => ({ ...s, loading: false, error: (err as Error).message }));
      }
    },
    [eventKey],
  );

  const reassignPick = useCallback(
    (team: number, fromSeed: number, toSeed: number) => {
      setState((s) => ({
        ...s,
        method: "user_edited",
        alliances: s.alliances.map((slot) => {
          if (slot.seed === fromSeed) {
            return { ...slot, picks: slot.picks.filter((t) => t !== team) };
          }
          if (slot.seed === toSeed) {
            return { ...slot, picks: [...slot.picks, team] };
          }
          return slot;
        }),
      }));
    },
    [],
  );

  const save = useCallback(
    async (name: string) => {
      if (!eventKey) return;
      setState((s) => ({ ...s, loading: true, error: null }));
      try {
        await saveScenario(eventKey, name, state.method, state.rankings, state.alliances);
        await loadScenarios();
        setState((s) => ({ ...s, loading: false }));
      } catch (err) {
        setState((s) => ({ ...s, loading: false, error: (err as Error).message }));
      }
    },
    [eventKey, state.method, state.rankings, state.alliances, loadScenarios],
  );

  const removeScenario = useCallback(
    async (id: number) => {
      try {
        await deleteScenario(id);
        await loadScenarios();
      } catch (err) {
        setState((s) => ({ ...s, error: (err as Error).message }));
      }
    },
    [loadScenarios],
  );

  return { ...state, generate, reassignPick, save, loadScenarios, removeScenario };
}

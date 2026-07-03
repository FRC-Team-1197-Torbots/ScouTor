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

  // Removes `team` from whatever pick slot it currently occupies (on any
  // alliance) before it's assigned elsewhere; a team can only ever be picked
  // onto one alliance at a time.
  function withoutTeamFromPicks(alliances: AllianceSlot[], team: number): AllianceSlot[] {
    return alliances.map((slot) => ({ ...slot, picks: slot.picks.filter((t) => t !== team) }));
  }

  // Captains are just whichever team is picking first for that seed in this
  // simulation — nothing stops a strategist from exploring "what if a
  // different team captained this seed" here. Reassigning a captain always
  // swaps with whatever the new captain displaces, so no alliance is ever
  // left without one:
  //  - newTeam was captain of another seed -> the two captains trade places.
  //  - newTeam was a pick (on this or another seed) -> the old captain takes
  //    over that exact pick slot.
  //  - newTeam was unassigned -> the old captain simply becomes available.
  const setCaptain = useCallback((seed: number, newTeam: number) => {
    setState((s) => {
      const current = s.alliances.find((slot) => slot.seed === seed);
      const displaced = current?.captain;
      if (displaced === undefined || displaced === newTeam) return s;

      const newTeamCaptainOf = s.alliances.find((slot) => slot.captain === newTeam)?.seed;
      const newTeamPickOf = s.alliances.find((slot) => slot.picks.includes(newTeam))?.seed;

      const alliances = s.alliances.map((slot) => {
        if (slot.seed === seed) {
          const withNewCaptain = { ...slot, captain: newTeam };
          return newTeamPickOf === seed
            ? { ...withNewCaptain, picks: withNewCaptain.picks.map((t) => (t === newTeam ? displaced : t)) }
            : withNewCaptain;
        }
        if (newTeamCaptainOf !== undefined && slot.seed === newTeamCaptainOf) {
          return { ...slot, captain: displaced };
        }
        if (newTeamPickOf !== undefined && slot.seed === newTeamPickOf) {
          return { ...slot, picks: slot.picks.map((t) => (t === newTeam ? displaced : t)) };
        }
        return slot;
      });

      return { ...s, method: "user_edited", alliances };
    });
  }, []);

  // Manually reordering the ranked list is a separate edit surface from the
  // alliance board — it doesn't retroactively change an already-generated
  // board. Re-generating (or hand-editing the board) picks up the new order.
  const moveRanking = useCallback((teamNumber: number, direction: "up" | "down") => {
    setState((s) => {
      const index = s.rankings.findIndex((r) => r.teamNumber === teamNumber);
      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (index === -1 || swapWith < 0 || swapWith >= s.rankings.length) return s;

      const rankings = [...s.rankings];
      [rankings[index], rankings[swapWith]] = [rankings[swapWith], rankings[index]];

      return { ...s, method: "user_edited", rankings };
    });
  }, []);

  const addPick = useCallback((seed: number, team: number) => {
    setState((s) => ({
      ...s,
      method: "user_edited",
      alliances: withoutTeamFromPicks(s.alliances, team).map((slot) =>
        slot.seed === seed ? { ...slot, picks: [...slot.picks, team] } : slot
      ),
    }));
  }, []);

  const removePick = useCallback((seed: number, team: number) => {
    setState((s) => ({
      ...s,
      method: "user_edited",
      alliances: s.alliances.map((slot) =>
        slot.seed === seed ? { ...slot, picks: slot.picks.filter((t) => t !== team) } : slot
      ),
    }));
  }, []);

  const replacePick = useCallback((seed: number, oldTeam: number, newTeam: number) => {
    if (oldTeam === newTeam) return;
    setState((s) => ({
      ...s,
      method: "user_edited",
      alliances: withoutTeamFromPicks(s.alliances, newTeam).map((slot) =>
        slot.seed === seed
          ? { ...slot, picks: slot.picks.map((t) => (t === oldTeam ? newTeam : t)) }
          : slot
      ),
    }));
  }, []);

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

  return {
    ...state,
    generate,
    setCaptain,
    moveRanking,
    addPick,
    removePick,
    replacePick,
    save,
    loadScenarios,
    removeScenario,
  };
}

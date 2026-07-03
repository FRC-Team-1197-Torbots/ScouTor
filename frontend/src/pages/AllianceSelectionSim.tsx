import { useState } from "react";
import { useEvent } from "../store/EventContext";
import { useAllianceSim } from "../hooks/useAllianceSim";
import RankingTable from "../components/allianceSim/RankingTable";
import AllianceBoard from "../components/allianceSim/AllianceBoard";
import SaveScenarioForm from "../components/allianceSim/SaveScenarioForm";
import ScenarioList from "../components/allianceSim/ScenarioList";
import ScenarioComparison from "../components/allianceSim/ScenarioComparison";
import "./AllianceSelectionSim.css";

export default function AllianceSelectionSim() {
  const { selectedEvent } = useEvent();
  const eventKey = selectedEvent?.key ?? null;
  const {
    rankings,
    alliances,
    scenarios,
    loading,
    error,
    generate,
    setCaptain,
    moveRanking,
    addPick,
    removePick,
    replacePick,
    save,
    removeScenario,
  } = useAllianceSim(eventKey);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  function toggleSelect(id: number) {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }

  async function handleDelete(id: number) {
    await removeScenario(id);
    setSelectedIds((ids) => ids.filter((i) => i !== id));
  }

  if (!selectedEvent) {
    return (
      <div className="alliance-sim">
        <div className="alliance-sim-no-event">No event selected — choose one from the header.</div>
      </div>
    );
  }

  const selectedScenarios = scenarios.filter((s) => selectedIds.includes(s.id));

  return (
    <div className="alliance-sim">
      <div className="alliance-sim-toolbar">
        <div>
          <div className="alliance-sim-role">Strategist</div>
          <h1 className="alliance-sim-title">Alliance Selection Simulation</h1>
          <div className="alliance-sim-event">
            {selectedEvent.name} &middot; {selectedEvent.year}
          </div>
        </div>
        <button
          type="button"
          className="alliance-sim-generate"
          onClick={() => generate()}
          disabled={loading}
        >
          {loading ? "Generating…" : "Generate Auto-Pick Scenario"}
        </button>
      </div>

      {error && <div className="alliance-sim-error">{error}</div>}

      <div className="alliance-sim-main">
        <section className="alliance-sim-section">
          <h2>Ranked Pick List</h2>
          <RankingTable rankings={rankings} onMove={moveRanking} />
        </section>

        <section className="alliance-sim-section">
          <h2>Alliance Board</h2>
          <AllianceBoard
            alliances={alliances}
            rankings={rankings}
            onSetCaptain={setCaptain}
            onAddPick={addPick}
            onRemovePick={removePick}
            onReplacePick={replacePick}
          />
          <SaveScenarioForm onSave={save} disabled={alliances.length === 0 || loading} />
        </section>
      </div>

      <section className="alliance-sim-section">
        <h2>Saved Scenarios</h2>
        <ScenarioList
          scenarios={scenarios}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          onDelete={handleDelete}
        />
      </section>

      <section className="alliance-sim-section">
        <h2>Compare Scenarios</h2>
        <ScenarioComparison scenarios={selectedScenarios} />
      </section>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchMatch } from "../api/matches";
import type { FRCMatch } from "../types/match";
import { matchAllianceTeamNumbers, matchLabel } from "../types/match";
import type { MatchPhase, RobotPosition } from "../types/matchStrategy";
import { HOME_TEAM_NUMBER } from "../hooks/useHomeTeamMatches";
import { useMatchStrategyPlan } from "../hooks/useMatchStrategyPlan";
import StrategyFieldBoard from "../components/matchStrategy/StrategyFieldBoard";
import TeamBriefCard from "../components/matchStrategy/TeamBriefCard";
import FieldDiagram2026, {
  FIELD_ASPECT_RATIO,
  FIELD_WIDTH_INCHES,
  FIELD_HEIGHT_INCHES,
  ROBOT_FOOTPRINT_INCHES,
} from "../components/scouting/games/2026/FieldDiagram2026";
import "./MatchStrategyDetail.css";

const MARKER_SIZE = {
  width: ROBOT_FOOTPRINT_INCHES / FIELD_WIDTH_INCHES,
  height: ROBOT_FOOTPRINT_INCHES / FIELD_HEIGHT_INCHES,
};

const PHASES: { id: MatchPhase; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "teleop", label: "Teleop" },
  { id: "endgame", label: "Endgame" },
];

function defaultPositions(redTeams: number[], blueTeams: number[]): RobotPosition[] {
  const ys = [0.2, 0.5, 0.8];
  return [
    ...redTeams.map((teamNumber, i) => ({
      teamNumber, alliance: "red" as const, x: 0.08, y: ys[i] ?? 0.5, rotation: 90, paths: [],
    })),
    ...blueTeams.map((teamNumber, i) => ({
      teamNumber, alliance: "blue" as const, x: 0.92, y: ys[i] ?? 0.5, rotation: 270, paths: [],
    })),
  ];
}

export default function MatchStrategyDetail() {
  const { matchKey } = useParams<{ matchKey: string }>();
  const [match, setMatch] = useState<FRCMatch | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [activePhase, setActivePhase] = useState<MatchPhase>("auto");
  const [boardMode, setBoardMode] = useState<"move" | "draw">("move");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!matchKey) return;
    let cancelled = false;
    setMatchLoading(true);
    setMatchError(null);
    fetchMatch(matchKey)
      .then((m) => { if (!cancelled) { setMatch(m); setMatchLoading(false); } })
      .catch((err: unknown) => {
        if (!cancelled) { setMatchError((err as Error).message); setMatchLoading(false); }
      });
    return () => { cancelled = true; };
  }, [matchKey]);

  const redTeams = match ? matchAllianceTeamNumbers(match, "red") : [];
  const blueTeams = match ? matchAllianceTeamNumbers(match, "blue") : [];
  const rosterKnown = redTeams.length === 3 && blueTeams.length === 3;

  // The match's own event is authoritative for scoping the plan and the
  // other-robots data — never the header's currently-selected event, which
  // can point elsewhere independently of which match this page is showing.
  const plan = useMatchStrategyPlan(matchKey ?? null, match?.eventKey ?? null);

  if (matchLoading || plan.loading) return <p className="match-strategy-detail-status">Loading match…</p>;
  if (matchError) return <div className="match-strategy-detail-error">{matchError}</div>;
  if (!match) return null;

  // Each phase falls back to the roster-derived default layout independently
  // — a phase that's never been touched still shows a sensible starting
  // point (ADR-0016: markers are independent per phase, not shared).
  const phasePositions = plan.phases[activePhase];
  const displayedPositions =
    phasePositions.length > 0
      ? phasePositions
      : rosterKnown
        ? defaultPositions(redTeams, blueTeams)
        : [];

  function changePhase(phase: MatchPhase) {
    setActivePhase(phase);
    setSelectedIndex(null); // indices are only meaningful within one phase's array
  }

  function eraseLastStroke() {
    if (selectedIndex === null) return;
    const target = displayedPositions[selectedIndex];
    if (!target || target.paths.length === 0) return;
    const updated = displayedPositions.map((p, i) =>
      i === selectedIndex ? { ...p, paths: p.paths.slice(0, -1) } : p
    );
    plan.setPhasePositions(activePhase, updated);
  }

  // Clears every drawn stroke for every robot on the *current* phase tab —
  // positions/facing untouched, other phases untouched.
  function wipeAllStrokes() {
    const updated = displayedPositions.map((p) => ({ ...p, paths: [] }));
    plan.setPhasePositions(activePhase, updated);
  }

  const otherTeams = displayedPositions
    .filter((p) => p.teamNumber !== HOME_TEAM_NUMBER)
    .map((p) => {
      const alliance = p.alliance;
      const roster = alliance === "red" ? redTeams : blueTeams;
      const position = (roster.indexOf(p.teamNumber) + 1 || 1) as 1 | 2 | 3;
      return { teamNumber: p.teamNumber, alliance, alliancePosition: position };
    });

  const selectedHasStrokes =
    selectedIndex !== null && (displayedPositions[selectedIndex]?.paths.length ?? 0) > 0;
  const phaseHasAnyStrokes = displayedPositions.some((p) => p.paths.length > 0);

  return (
    <div className="match-strategy-detail">
      <h2 className="match-strategy-detail-title">{matchLabel(match)}</h2>

      {displayedPositions.length === 0 && (
        <p className="match-strategy-detail-status">
          Alliance rosters aren&rsquo;t available for this match yet — check back once TBA has
          published the schedule.
        </p>
      )}

      {displayedPositions.length > 0 && (
        <>
          <nav className="match-strategy-detail-phase-tabs" aria-label="Match phase">
            {PHASES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`match-strategy-detail-phase-tab ${activePhase === id ? "active" : ""}`}
                onClick={() => changePhase(id)}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="match-strategy-detail-board-controls">
            <div className="match-strategy-detail-mode-toggle">
              <button
                type="button"
                className={`match-strategy-detail-mode-btn ${boardMode === "move" ? "active" : ""}`}
                onClick={() => setBoardMode("move")}
              >
                Move
              </button>
              <button
                type="button"
                className={`match-strategy-detail-mode-btn ${boardMode === "draw" ? "active" : ""}`}
                onClick={() => setBoardMode("draw")}
              >
                Draw
              </button>
            </div>
            {boardMode === "draw" && (
              <>
                <span className="match-strategy-detail-draw-hint">
                  {selectedIndex !== null
                    ? `Drawing for ${displayedPositions[selectedIndex]?.teamNumber ?? ""}`
                    : "Tap a robot to draw its path"}
                </span>
                <button
                  type="button"
                  className="match-strategy-detail-erase"
                  disabled={!selectedHasStrokes}
                  onClick={eraseLastStroke}
                >
                  Erase last stroke
                </button>
                <button
                  type="button"
                  className="match-strategy-detail-wipe"
                  disabled={!phaseHasAnyStrokes}
                  onClick={wipeAllStrokes}
                >
                  Wipe drawings
                </button>
              </>
            )}
          </div>

          <StrategyFieldBoard
            markers={displayedPositions}
            onChange={(positions) => plan.setPhasePositions(activePhase, positions)}
            aspectRatio={FIELD_ASPECT_RATIO}
            markerSize={MARKER_SIZE}
            mode={boardMode}
            selectedIndex={selectedIndex}
            onSelectIndex={setSelectedIndex}
          >
            <FieldDiagram2026 />
          </StrategyFieldBoard>

          <label className="match-strategy-detail-notes-label">
            Notes
            <textarea
              className="match-strategy-detail-notes"
              value={plan.notes}
              onChange={(e) => plan.setNotes(e.target.value)}
              placeholder="Discussion notes: roles, priorities, defense assignments…"
              rows={4}
            />
          </label>

          <div className="match-strategy-detail-save-row">
            <button
              type="button"
              className="match-strategy-detail-save"
              disabled={!plan.dirty || plan.saving}
              onClick={() => plan.save()}
            >
              {plan.saving ? "Saving…" : "Save Plan"}
            </button>
            {plan.dirty && !plan.saving && (
              <span className="match-strategy-detail-dirty">Unsaved changes</span>
            )}
            {plan.error && <span className="match-strategy-detail-save-error">{plan.error}</span>}
          </div>

          <section className="match-strategy-detail-others">
            <h3>Other Robots</h3>
            <div className="match-strategy-detail-others-grid">
              {otherTeams.map((t) => (
                <TeamBriefCard
                  key={t.teamNumber}
                  teamNumber={t.teamNumber}
                  alliance={t.alliance}
                  alliancePosition={t.alliancePosition}
                  eventKey={match.eventKey}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

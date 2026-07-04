from dataclasses import dataclass, field
from typing import Literal, Mapping, Union


@dataclass(frozen=True)
class IncrementalEventConfig:
    """A genuinely cumulative event — e.g. a fuel counter increment/decrement.
    Contribution to cumulative score = delta * points_per_unit, summed."""

    points_per_unit: float = 0.0
    kind: Literal["incremental"] = "incremental"


@dataclass(frozen=True)
class StateEventConfig:
    """A toggle/state event re-fired on every click, including a scout
    correcting a mis-click. Contribution to cumulative score at each firing
    is the *change* between the previous and new state's point value for
    this specific event type, not the new value alone — otherwise an
    on-then-off correction would double-count instead of netting to zero."""

    points_by_value: Mapping[str, float] = field(default_factory=dict)
    kind: Literal["state"] = "state"


@dataclass(frozen=True)
class FractionEventConfig:
    """A fraction-of-capacity event (e.g. "emptied 3/4 of the hopper") —
    value is {"fraction": float, "x": float, "y": float}. Contribution =
    round(fraction * a per-team capacity) * points_per_unit. Unlike the
    other two kinds, this one needs data outside the event+config tuple
    (the scored team's pit-reported capacity) — see reconstruct_match_series's
    team_context parameter. Per ADR-0014."""

    points_per_unit: float = 0.0
    kind: Literal["fraction"] = "fraction"


EventConfig = Union[IncrementalEventConfig, StateEventConfig, FractionEventConfig]

# Keyed by ScoringEvent.type exactly as emitted by PhaseAuto/PhaseTeleop/PhaseEndgame/Counter.
# Values confirmed against frontend/src/config/games/2026.json.
SCORING_CONFIG_2026: dict[str, EventConfig] = {
    "fuel": IncrementalEventConfig(points_per_unit=1.0),  # "1 pt each", both auto and teleop
    "fuel_shot": FractionEventConfig(points_per_unit=1.0),  # fraction-of-hopper input, ADR-0014
    "mobility": StateEventConfig(points_by_value={"on": 0.0, "off": 0.0}),  # no point value in config today
    "level1_climb": StateEventConfig(points_by_value={"on": 15.0, "off": 0.0}),
    "defense": StateEventConfig(points_by_value={"on": 0.0, "off": 0.0}),  # informational only
    "disabled": StateEventConfig(points_by_value={"on": 0.0, "off": 0.0}),  # informational only
    "climb": StateEventConfig(
        points_by_value={"none": 0.0, "level2": 20.0, "level3": 30.0, "failed": 0.0}
    ),
}

# Sourced from match.totalDuration in frontend/src/config/games/2026.json.
MATCH_DURATION_SECONDS_2026 = 160

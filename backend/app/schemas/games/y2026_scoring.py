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


EventConfig = Union[IncrementalEventConfig, StateEventConfig]

# Keyed by ScoringEvent.type exactly as emitted by PhaseAuto/PhaseTeleop/PhaseEndgame/Counter.
# Values confirmed against frontend/src/config/games/2026.json.
SCORING_CONFIG_2026: dict[str, EventConfig] = {
    "fuel": IncrementalEventConfig(points_per_unit=1.0),  # "1 pt each", both auto and teleop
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

import { useRef, useState } from "react";
import type { PathPoint, RobotPosition } from "../../types/matchStrategy";
import "./StrategyFieldBoard.css";

interface StrategyFieldBoardProps {
  markers: RobotPosition[];
  onChange: (markers: RobotPosition[]) => void;
  // Width/height ratio of the full field diagram.
  aspectRatio: number;
  // Marker footprint as a fraction (0-1) of the full diagram's width/height —
  // same convention FieldMap uses, so a real-world robot footprint can be
  // passed in by the season-specific caller without this component knowing
  // real-world units.
  markerSize?: { width: number; height: number };
  // "move": drag-to-reposition / drag-handle-to-rotate, exactly ADR-0013's
  // original behavior. "draw": tap a marker to select it, then drag
  // elsewhere on the board to draw a freehand stroke for that robot —
  // ADR-0016. The two are mutually exclusive, explicit modes rather than
  // inferred from the gesture itself (see ADR-0016's rationale).
  mode: "move" | "draw";
  selectedIndex: number | null;
  onSelectIndex: (index: number | null) => void;
  children: React.ReactNode; // full field diagram, season-specific
}

const DEFAULT_MARKER_SIZE = { width: 0.05, height: 0.05 };
const ROTATE_HANDLE_CLASS = "strategy-field-board-rotate-handle";
const MARKER_INDEX_ATTR = "data-marker-index";
// Minimum pointer movement (fraction-of-diagram units) between two recorded
// stroke points — keeps a multi-second drag from recording thousands of
// near-duplicate points; straight segments between points this close still
// read as a smooth freehand line. Per ADR-0016.
const MIN_POINT_DISTANCE = 0.006;

type DragMode = "place" | "rotate";

// Generalizes FieldMap's single-marker pointer/rotate interaction (viewBox
// math, place/rotate modes, rotate-handle-as-child-circle) to N simultaneous
// markers. Unlike FieldMap, every marker exists from the start (a match
// always has exactly 6 robots) — there's no click-empty-space-to-create,
// only reposition/rotate an existing marker, identified via a
// data-marker-index attribute on whatever the pointer landed on.
export default function StrategyFieldBoard({
  markers,
  onChange,
  aspectRatio,
  markerSize = DEFAULT_MARKER_SIZE,
  mode,
  selectedIndex,
  onSelectIndex,
  children,
}: StrategyFieldBoardProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ index: number; mode: DragMode } | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<PathPoint[] | null>(null);
  const fullViewBoxWidth = aspectRatio * 100;
  const viewBoxHeight = 100;
  const markerWidth = markerSize.width * fullViewBoxWidth;
  const markerHeight = markerSize.height * viewBoxHeight;

  function pointFromEvent(e: React.PointerEvent<SVGSVGElement>): PathPoint {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  }

  function rotationFromEvent(e: React.PointerEvent<SVGSVGElement>, center: RobotPosition): number {
    const rect = svgRef.current!.getBoundingClientRect();
    const centerPxX = rect.left + center.x * rect.width;
    const centerPxY = rect.top + center.y * rect.height;
    const dx = e.clientX - centerPxX;
    const dy = e.clientY - centerPxY;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    return deg < 0 ? deg + 360 : deg;
  }

  function indexFromTarget(target: Element): number | null {
    const attr = target.closest(`[${MARKER_INDEX_ATTR}]`)?.getAttribute(MARKER_INDEX_ATTR);
    return attr === undefined || attr === null ? null : parseInt(attr, 10);
  }

  function replaceMarker(index: number, patch: Partial<RobotPosition>) {
    onChange(markers.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const index = indexFromTarget(e.target as Element);

    if (mode === "move") {
      if (index === null) return;
      svgRef.current?.setPointerCapture(e.pointerId);
      const isHandle = (e.target as Element).classList?.contains(ROTATE_HANDLE_CLASS);
      if (isHandle) {
        dragRef.current = { index, mode: "rotate" };
        replaceMarker(index, { rotation: rotationFromEvent(e, markers[index]) });
      } else {
        dragRef.current = { index, mode: "place" };
        replaceMarker(index, pointFromEvent(e));
      }
      return;
    }

    // Draw mode: tapping a marker selects it (never starts a stroke from
    // there); dragging anywhere else, with a robot already selected, starts
    // a new stroke for that robot.
    if (index !== null) {
      onSelectIndex(index);
      return;
    }
    if (selectedIndex === null) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    setDrawingPoints([pointFromEvent(e)]);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (mode === "move") {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.mode === "place") {
        replaceMarker(drag.index, pointFromEvent(e));
      } else {
        replaceMarker(drag.index, { rotation: rotationFromEvent(e, markers[drag.index]) });
      }
      return;
    }

    if (!drawingPoints) return;
    const pt = pointFromEvent(e);
    const last = drawingPoints[drawingPoints.length - 1];
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy >= MIN_POINT_DISTANCE * MIN_POINT_DISTANCE) {
      setDrawingPoints((pts) => (pts ? [...pts, pt] : [pt]));
    }
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (mode === "move") {
      dragRef.current = null;
      svgRef.current?.releasePointerCapture(e.pointerId);
      return;
    }

    if (drawingPoints && drawingPoints.length >= 2 && selectedIndex !== null) {
      const stroke = { id: crypto.randomUUID(), points: drawingPoints };
      replaceMarker(selectedIndex, { paths: [...markers[selectedIndex].paths, stroke] });
    }
    setDrawingPoints(null);
    svgRef.current?.releasePointerCapture(e.pointerId);
  }

  function toViewBoxPoints(points: PathPoint[]): string {
    return points.map((p) => `${p.x * fullViewBoxWidth},${p.y * viewBoxHeight}`).join(" ");
  }

  return (
    <svg
      ref={svgRef}
      className={`strategy-field-board-surface strategy-field-board-surface--${mode}`}
      style={{ aspectRatio }}
      viewBox={`0 0 ${fullViewBoxWidth} ${viewBoxHeight}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {children}

      {markers.map((m) => {
        const color = m.alliance === "red" ? "var(--alliance-red-line)" : "var(--alliance-blue-line)";
        return m.paths.map((stroke) => (
          <polyline
            key={stroke.id}
            className="strategy-field-board-path"
            style={{ stroke: color }}
            points={toViewBoxPoints(stroke.points)}
          />
        ));
      })}

      {mode === "draw" && drawingPoints && selectedIndex !== null && (
        <polyline
          className="strategy-field-board-path strategy-field-board-path--drawing"
          style={{ stroke: markers[selectedIndex].alliance === "red" ? "var(--alliance-red-line)" : "var(--alliance-blue-line)" }}
          points={toViewBoxPoints(drawingPoints)}
        />
      )}

      {markers.map((m, i) => {
        const centerX = m.x * fullViewBoxWidth;
        const centerY = m.y * viewBoxHeight;
        const boxTopY = centerY - markerHeight / 2;
        const arrowHalfWidth = markerWidth * 0.22;
        const arrowHeight = markerHeight * 0.35;
        const arrowTipY = boxTopY - arrowHeight;
        const handleRadius = Math.min(markerWidth, markerHeight) * 0.4;
        const handleY = arrowTipY - handleRadius - 1.5;
        const color = m.alliance === "red" ? "var(--alliance-red-line)" : "var(--alliance-blue-line)";
        const isSelected = mode === "draw" && i === selectedIndex;

        return (
          <g key={`${m.teamNumber}-${i}`} transform={`rotate(${m.rotation} ${centerX} ${centerY})`}>
            <rect
              {...{ [MARKER_INDEX_ATTR]: i }}
              className={`strategy-field-board-marker ${isSelected ? "selected" : ""}`}
              style={{ fill: color }}
              x={centerX - markerWidth / 2}
              y={boxTopY}
              width={markerWidth}
              height={markerHeight}
            />
            <polygon
              className="strategy-field-board-marker-arrow"
              pointerEvents="none"
              points={`${centerX},${arrowTipY} ${centerX - arrowHalfWidth},${boxTopY} ${centerX + arrowHalfWidth},${boxTopY}`}
            />
            <text
              className="strategy-field-board-marker-label"
              x={centerX}
              y={centerY}
              pointerEvents="none"
              transform={`rotate(${-m.rotation} ${centerX} ${centerY})`}
            >
              {m.teamNumber}
            </text>
            {mode === "move" && (
              <>
                <circle
                  {...{ [MARKER_INDEX_ATTR]: i }}
                  className={ROTATE_HANDLE_CLASS}
                  cx={centerX}
                  cy={handleY}
                  r={handleRadius * 2.5}
                />
                <circle
                  {...{ [MARKER_INDEX_ATTR]: i }}
                  className={`strategy-field-board-marker ${ROTATE_HANDLE_CLASS}`}
                  style={{ fill: color }}
                  cx={centerX}
                  cy={handleY}
                  r={handleRadius}
                />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

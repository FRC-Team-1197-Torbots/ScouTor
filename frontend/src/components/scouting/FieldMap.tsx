import { useRef } from "react";
import "./FieldMap.css";

export interface FieldPoint {
  x: number; // 0-1 fraction of the diagram width
  y: number; // 0-1 fraction of the diagram height
  // Facing direction in degrees, 0-360, clockwise from "up" (toward y=0) —
  // same convention as SVG's rotate(). Absolute diagram space, not mirrored
  // per alliance, same as x/y.
  rotation: number;
}

interface FieldMapCrop {
  xStart: number; // 0-1 fraction of the full diagram width, left edge of the visible window
  xEnd: number; // 0-1 fraction of the full diagram width, right edge of the visible window
}

interface FieldMapProps {
  label: string;
  value: FieldPoint | null;
  onChange: (pos: FieldPoint | null) => void;
  // Width/height ratio of the *full* diagram (e.g. a real field render's
  // native aspect ratio), before any crop is applied. Defaults to a square.
  aspectRatio?: number;
  // Restricts the visible window to a horizontal slice of the full diagram
  // (e.g. one alliance's half) without changing the coordinate space:
  // `value` and marker placement stay in absolute full-diagram fractions
  // regardless of crop, only the visible viewBox window narrows. Defaults
  // to the full width.
  crop?: FieldMapCrop;
  markerColor?: string;
  // Marker footprint as a fraction (0-1) of the full diagram's width/height —
  // same normalized convention as `value`, so callers can size a marker to a
  // real-world dimension (e.g. a robot footprint) without needing to know
  // this component's internal viewBox units. Defaults to a small dot-sized
  // square.
  markerSize?: { width: number; height: number };
  children: React.ReactNode; // season-specific diagram, drawn in the full (uncropped) viewBox
}

const FULL_CROP: FieldMapCrop = { xStart: 0, xEnd: 1 };
const DEFAULT_MARKER_SIZE = { width: 0.06, height: 0.06 };
const ROTATE_HANDLE_CLASS = "field-map-rotate-handle";

// Game-agnostic tap/drag point-and-orientation picker over an SVG diagram.
// The diagram itself (field art) is season-specific and passed in as
// children so this component never needs to know what game is active.
//
// Known limitation: the drag surface is only pointer-operable, not
// keyboard-operable (only the Clear button is a real focusable control).
// Acceptable for a first pass — this is optional descriptive data, not a
// required field.
export default function FieldMap({
  label,
  value,
  onChange,
  aspectRatio = 1,
  crop = FULL_CROP,
  markerColor = "var(--red)",
  markerSize = DEFAULT_MARKER_SIZE,
  children,
}: FieldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragModeRef = useRef<"place" | "rotate" | null>(null);
  const fullViewBoxWidth = aspectRatio * 100;
  const viewBoxHeight = 100;
  const cropFraction = crop.xEnd - crop.xStart;
  const cropViewBoxMinX = crop.xStart * fullViewBoxWidth;
  const cropViewBoxWidth = cropFraction * fullViewBoxWidth;
  const markerWidth = markerSize.width * fullViewBoxWidth;
  const markerHeight = markerSize.height * viewBoxHeight;

  function pointFromEvent(e: React.PointerEvent<SVGSVGElement>): FieldPoint {
    const rect = svgRef.current!.getBoundingClientRect();
    // Fraction within the *visible* (possibly cropped) window...
    const localX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    // ...remapped back to a fraction of the full, uncropped diagram, since
    // stored coordinates are always absolute regardless of what's on screen.
    const x = crop.xStart + localX * cropFraction;
    // Repositioning an existing marker keeps its facing; a brand-new marker
    // starts pointing "up" until the scout drags the rotate handle.
    return { x, y, rotation: value?.rotation ?? 0 };
  }

  // Angle (degrees, clockwise from "up") from `center` to the pointer,
  // for dragging the rotate handle.
  function rotationFromEvent(e: React.PointerEvent<SVGSVGElement>, center: FieldPoint): number {
    const rect = svgRef.current!.getBoundingClientRect();
    const localCenterXFraction = (center.x - crop.xStart) / cropFraction;
    const centerPxX = rect.left + localCenterXFraction * rect.width;
    const centerPxY = rect.top + center.y * rect.height;
    const dx = e.clientX - centerPxX;
    const dy = e.clientY - centerPxY;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    return deg < 0 ? deg + 360 : deg;
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    svgRef.current?.setPointerCapture(e.pointerId);
    const isHandle = (e.target as Element).classList?.contains(ROTATE_HANDLE_CLASS);
    if (isHandle && value) {
      dragModeRef.current = "rotate";
      onChange({ ...value, rotation: rotationFromEvent(e, value) });
    } else {
      dragModeRef.current = "place";
      onChange(pointFromEvent(e));
    }
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (dragModeRef.current === "place") {
      onChange(pointFromEvent(e));
    } else if (dragModeRef.current === "rotate" && value) {
      onChange({ ...value, rotation: rotationFromEvent(e, value) });
    }
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    dragModeRef.current = null;
    svgRef.current?.releasePointerCapture(e.pointerId);
  }

  return (
    <div className="field-map">
      <div className="field-map-header">
        <span className="field-map-label">{label}</span>
        {value && (
          <button
            type="button"
            className="field-map-clear"
            onClick={() => onChange(null)}
          >
            Clear
          </button>
        )}
      </div>
      <svg
        ref={svgRef}
        className="field-map-surface"
        style={{ aspectRatio: cropFraction * aspectRatio }}
        viewBox={`${cropViewBoxMinX} 0 ${cropViewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {children}
        {value && (() => {
          const centerX = value.x * fullViewBoxWidth;
          const centerY = value.y * viewBoxHeight;
          const boxTopY = centerY - markerHeight / 2;
          const arrowHalfWidth = markerWidth * 0.22;
          const arrowHeight = markerHeight * 0.35;
          const arrowTipY = boxTopY - arrowHeight;
          const handleRadius = Math.min(markerWidth, markerHeight) * 0.4;
          const handleY = arrowTipY - handleRadius - 1.5;
          return (
            <g transform={`rotate(${value.rotation} ${centerX} ${centerY})`}>
              <rect
                className="field-map-marker"
                style={{ fill: markerColor }}
                x={centerX - markerWidth / 2}
                y={boxTopY}
                width={markerWidth}
                height={markerHeight}
              />
              {/* Points toward the front (intake side) of the marked robot. */}
              <polygon
                className="field-map-marker-arrow"
                points={`${centerX},${arrowTipY} ${centerX - arrowHalfWidth},${boxTopY} ${centerX + arrowHalfWidth},${boxTopY}`}
              />
              {/* Drag to set facing. A larger transparent circle underneath
                  widens the touch target beyond the visible knob. */}
              <circle
                className={ROTATE_HANDLE_CLASS}
                cx={centerX}
                cy={handleY}
                r={handleRadius * 2.5}
              />
              <circle
                className={`field-map-marker ${ROTATE_HANDLE_CLASS}`}
                style={{ fill: markerColor }}
                cx={centerX}
                cy={handleY}
                r={handleRadius}
              />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

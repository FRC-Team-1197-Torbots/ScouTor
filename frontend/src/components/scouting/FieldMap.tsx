import { useRef } from "react";
import "./FieldMap.css";

export interface FieldPoint {
  x: number; // 0-1 fraction of the diagram width
  y: number; // 0-1 fraction of the diagram height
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
  children: React.ReactNode; // season-specific diagram, drawn in the full (uncropped) viewBox
}

const FULL_CROP: FieldMapCrop = { xStart: 0, xEnd: 1 };

// Game-agnostic tap/drag point picker over an SVG diagram. The diagram
// itself (field art) is season-specific and passed in as children so this
// component never needs to know what game is active.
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
  children,
}: FieldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);
  const fullViewBoxWidth = aspectRatio * 100;
  const viewBoxHeight = 100;
  const cropFraction = crop.xEnd - crop.xStart;
  const cropViewBoxMinX = crop.xStart * fullViewBoxWidth;
  const cropViewBoxWidth = cropFraction * fullViewBoxWidth;

  function pointFromEvent(e: React.PointerEvent<SVGSVGElement>): FieldPoint {
    const rect = svgRef.current!.getBoundingClientRect();
    // Fraction within the *visible* (possibly cropped) window...
    const localX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    // ...remapped back to a fraction of the full, uncropped diagram, since
    // stored coordinates are always absolute regardless of what's on screen.
    const x = crop.xStart + localX * cropFraction;
    return { x, y };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    draggingRef.current = true;
    svgRef.current?.setPointerCapture(e.pointerId);
    onChange(pointFromEvent(e));
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingRef.current) return;
    onChange(pointFromEvent(e));
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    draggingRef.current = false;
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
        {value && (
          <circle
            className="field-map-marker"
            style={{ fill: markerColor }}
            cx={value.x * fullViewBoxWidth}
            cy={value.y * viewBoxHeight}
            r={3}
          />
        )}
      </svg>
    </div>
  );
}

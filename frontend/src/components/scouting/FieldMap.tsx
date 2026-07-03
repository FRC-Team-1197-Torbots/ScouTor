import { useRef } from "react";
import "./FieldMap.css";

export interface FieldPoint {
  x: number; // 0-1 fraction of the diagram width
  y: number; // 0-1 fraction of the diagram height
}

interface FieldMapProps {
  label: string;
  value: FieldPoint | null;
  onChange: (pos: FieldPoint | null) => void;
  // Width/height ratio of the diagram (e.g. a real field render's native
  // aspect ratio). Defaults to a square. The rendered CSS box always
  // matches this exactly (via the `aspectRatio` style below) so the SVG
  // viewBox never gets letterboxed — letterboxing would throw off the
  // pointer-to-fraction math, which assumes the element's bounding box IS
  // the diagram with no padding.
  aspectRatio?: number;
  children: React.ReactNode; // season-specific diagram, drawn in the same viewBox
}

// Game-agnostic tap/drag point picker over an SVG diagram. The diagram
// itself (field art) is season-specific and passed in as children so this
// component never needs to know what game is active.
//
// Known limitation: the drag surface is only pointer-operable, not
// keyboard-operable (only the Clear button is a real focusable control).
// Acceptable for a first pass — this is optional descriptive data, not a
// required field.
export default function FieldMap({ label, value, onChange, aspectRatio = 1, children }: FieldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);
  const viewBoxWidth = aspectRatio * 100;
  const viewBoxHeight = 100;

  function pointFromEvent(e: React.PointerEvent<SVGSVGElement>): FieldPoint {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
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
        style={{ aspectRatio }}
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {children}
        {value && (
          <circle
            className="field-map-marker"
            cx={value.x * viewBoxWidth}
            cy={value.y * viewBoxHeight}
            r={3}
          />
        )}
      </svg>
    </div>
  );
}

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
  children: React.ReactNode; // season-specific diagram, drawn in the same 0-100 viewBox
}

// Game-agnostic tap/drag point picker over an SVG diagram. The diagram
// itself (field art) is season-specific and passed in as children so this
// component never needs to know what game is active.
//
// Known limitation: the drag surface is only pointer-operable, not
// keyboard-operable (only the Clear button is a real focusable control).
// Acceptable for a first pass — this is optional descriptive data, not a
// required field.
export default function FieldMap({ label, value, onChange, children }: FieldMapProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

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
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {children}
        {value && (
          <circle
            className="field-map-marker"
            cx={value.x * 100}
            cy={value.y * 100}
            r={3.5}
          />
        )}
      </svg>
    </div>
  );
}

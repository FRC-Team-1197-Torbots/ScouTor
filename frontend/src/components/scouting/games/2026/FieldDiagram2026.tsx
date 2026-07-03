// Original schematic, not a licensed field render — see ADR-0009. Draws in
// the same 0-100 viewBox as FieldMap's picker surface.
export default function FieldDiagram2026() {
  return (
    <g>
      <rect x={4} y={30} width={46} height={40} fill="var(--alliance-red)" opacity={0.18} />
      <rect x={50} y={30} width={46} height={40} fill="var(--alliance-blue)" opacity={0.18} />
      <rect
        x={4}
        y={30}
        width={92}
        height={40}
        fill="none"
        stroke="var(--border)"
        strokeWidth={0.75}
      />
      <line x1={50} y1={30} x2={50} y2={70} stroke="var(--border)" strokeWidth={0.75} />
      <text x={10} y={38} fontSize={4} fill="var(--alliance-red-text)" opacity={0.7}>
        RED
      </text>
      <text x={82} y={38} fontSize={4} fill="var(--alliance-blue-text)" opacity={0.7}>
        BLUE
      </text>
    </g>
  );
}

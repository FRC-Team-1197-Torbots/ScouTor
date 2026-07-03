import type { Alliance } from "../../../../types/scouting";
import fieldImage from "./field.png";

// Native pixel dimensions of field.png — the source of truth for the field's
// aspect ratio. Exported so PreMatchExtra2026 can hand FieldMap the same
// ratio, keeping the image (drawn here) and the picker surface (sized by
// FieldMap) in exact agreement — otherwise the image would be stretched or
// letterboxed relative to the tap/drag coordinate space.
const FIELD_IMAGE_WIDTH = 600;
const FIELD_IMAGE_HEIGHT = 315;
export const FIELD_ASPECT_RATIO = FIELD_IMAGE_WIDTH / FIELD_IMAGE_HEIGHT;

// field.png shows the red alliance on the left half, blue on the right —
// this is the one place that orientation fact is recorded, so FieldMap's
// crop window can show a scout only their own alliance's side while
// starting-position data stays in absolute full-field coordinates.
export const ALLIANCE_CROP: Record<Alliance, { xStart: number; xEnd: number }> = {
  red: { xStart: 0, xEnd: 0.5 },
  blue: { xStart: 0.5, xEnd: 1 },
};

// Drawn in a viewBox sized `0 0 (FIELD_ASPECT_RATIO * 100) 100` by FieldMap.
export default function FieldDiagram2026() {
  const width = FIELD_ASPECT_RATIO * 100;
  return <image href={fieldImage} x={0} y={0} width={width} height={100} preserveAspectRatio="none" />;
}

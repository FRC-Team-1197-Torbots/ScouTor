import fieldImage from "./field.png";

// Native pixel dimensions of field.png — the source of truth for the field's
// aspect ratio. Exported so PreMatchExtra2026 can hand FieldMap the same
// ratio, keeping the image (drawn here) and the picker surface (sized by
// FieldMap) in exact agreement — otherwise the image would be stretched or
// letterboxed relative to the tap/drag coordinate space.
const FIELD_IMAGE_WIDTH = 600;
const FIELD_IMAGE_HEIGHT = 315;
export const FIELD_ASPECT_RATIO = FIELD_IMAGE_WIDTH / FIELD_IMAGE_HEIGHT;

// Drawn in a viewBox sized `0 0 (FIELD_ASPECT_RATIO * 100) 100` by FieldMap.
export default function FieldDiagram2026() {
  const width = FIELD_ASPECT_RATIO * 100;
  return <image href={fieldImage} x={0} y={0} width={width} height={100} preserveAspectRatio="none" />;
}

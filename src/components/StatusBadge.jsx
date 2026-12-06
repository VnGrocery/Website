import { toneOf } from "../lib/format.js";
import { labelOf } from "../lib/constants.js";

export default function StatusBadge({ value, tone, label }) {
  const resolvedTone = tone || toneOf(value);
  const klass = resolvedTone === "secondary" ? "neutral" : resolvedTone;
  return <span className={`badge badge-${klass}`}>{label || labelOf(value)}</span>;
}

import { statusLabel } from "../utils/labels.js";

const toneByValue = {
  OPERATIONAL: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  OPEN: "bg-sky-50 text-sky-800 ring-sky-200",
  IN_PROGRESS: "bg-amber-50 text-amber-800 ring-amber-200",
  ON_HOLD: "bg-stone-100 text-stone-700 ring-stone-200",
  COMPLETED: "bg-stone-100 text-stone-700 ring-stone-200",
  CANCELLED: "bg-stone-100 text-stone-500 ring-stone-200",
  CRITICAL: "bg-red-50 text-red-800 ring-red-200",
  HIGH: "bg-orange-50 text-orange-800 ring-orange-200",
  MEDIUM: "bg-amber-50 text-amber-800 ring-amber-200",
  LOW: "bg-stone-100 text-stone-600 ring-stone-200",
  DEGRADED: "bg-amber-50 text-amber-800 ring-amber-200",
  OFFLINE: "bg-red-50 text-red-800 ring-red-200",
  DECOMMISSIONED: "bg-stone-100 text-stone-500 ring-stone-200",
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-800 ring-red-200",
};

export default function StatusBadge({ value, label }) {
  const tone = toneByValue[value] || "bg-stone-100 text-stone-700 ring-stone-200";
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${tone}`}>
      {label || statusLabel(value)}
    </span>
  );
}

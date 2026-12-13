import type { CashTimeline } from "@/lib/types";

/** "Dec 28–30" style range from timeline strings like "Dec 28, 2026". */
export function formatBankWindowShort(timeline: CashTimeline): string {
  const start = parseShortDate(timeline.earliestBank);
  const end = parseShortDate(timeline.latestBank);
  if (!start || !end) {
    return `${timeline.earliestBank} – ${timeline.latestBank}`;
  }
  if (start.month === end.month) {
    return `${start.month} ${start.day}–${end.day}`;
  }
  return `${start.month} ${start.day} – ${end.month} ${end.day}`;
}

function parseShortDate(isoLabel: string): { month: string; day: string } | null {
  const parts = isoLabel.replace(",", "").split(/\s+/);
  if (parts.length < 2) {
    return null;
  }
  return { month: parts[0], day: parts[1] };
}
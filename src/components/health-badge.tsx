import { verdictForHealth, verdictToneClasses } from "@/lib/verdict";
import type { HealthBadge } from "@/lib/types";

export function HealthBadgePill({
  badge,
  size = "sm",
  pop = false,
  className = "",
}: {
  badge: HealthBadge | string;
  size?: "sm" | "lg";
  pop?: boolean;
  className?: string;
}) {
  const verdict = verdictForHealth(badge);
  const sizeClass =
    size === "lg"
      ? "px-4 py-1.5 text-xs font-bold tracking-wide sm:text-sm"
      : "px-2.5 py-0.5 text-[10px] font-bold tracking-wide sm:text-[11px]";

  return (
    <span
      className={`verdict-badge inline-flex items-center rounded-full border ${sizeClass} ${verdictToneClasses(verdict.tone)} ${pop ? "verdict-reveal" : ""} ${className}`}
    >
      {verdict.label}
    </span>
  );
}
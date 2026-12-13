import type { HealthBadge } from "@/lib/types";

const STYLES: Record<HealthBadge, string> = {
  ZOMBIE: "border-crimson/40 bg-crimson/10 text-crimson",
  CROWDED: "border-amber/40 bg-amber/10 text-amber",
  HEALTHY: "border-emerald/40 bg-emerald/10 text-emerald",
};

export function HealthBadgePill({ badge }: { badge: HealthBadge | string }) {
  const key = (badge in STYLES ? badge : "HEALTHY") as HealthBadge;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${STYLES[key]}`}
    >
      {key}
    </span>
  );
}
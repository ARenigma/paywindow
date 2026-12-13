import type { HealthBadge } from "@/lib/types";

export type VerdictTone = "skip" | "crowded" | "worth";

export interface Verdict {
  tone: VerdictTone;
  label: string;
  shortLabel: string;
}

const VERDICTS: Record<HealthBadge, Verdict> = {
  ZOMBIE: {
    tone: "skip",
    label: "DEAD POOL — SKIP",
    shortLabel: "Skip",
  },
  CROWDED: {
    tone: "crowded",
    label: "SUPER CROWDED",
    shortLabel: "Crowded",
  },
  HEALTHY: {
    tone: "worth",
    label: "WORTH CLIPPING",
    shortLabel: "Worth it",
  },
};

export function verdictForHealth(badge: HealthBadge | string): Verdict {
  if (badge in VERDICTS) {
    return VERDICTS[badge as HealthBadge];
  }
  return VERDICTS.HEALTHY;
}

/** Short motivational line under the verdict — gamified but honest. */
export function verdictCheer(tone: VerdictTone): string {
  switch (tone) {
    case "worth":
      return "You found a good one — ship it.";
    case "crowded":
      return "Still pays, but you’re splitting the pot.";
    case "skip":
      return "Save your edit — this pool’s toast.";
    default: {
      const _exhaustive: never = tone;
      return _exhaustive;
    }
  }
}

export function verdictToneClasses(tone: VerdictTone): string {
  switch (tone) {
    case "skip":
      return "border-crimson/50 bg-crimson/15 text-crimson";
    case "crowded":
      return "border-amber/50 bg-amber/15 text-amber";
    case "worth":
      return "border-lime/50 bg-lime/15 text-lime";
    default: {
      const _exhaustive: never = tone;
      return _exhaustive;
    }
  }
}
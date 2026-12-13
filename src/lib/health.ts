import type {
  BurnRateResult,
  HealthBadge,
  ParsedCampaign,
  SnapshotRow,
} from "@/lib/types";

const ZOMBIE_REMAINING_THRESHOLD_CENTS = 50_000;
const ZOMBIE_PERCENT_USED = 85;
const CROWDED_DOLLARS_PER_CREATOR = 15;
const CROWDED_MIN_CREATORS = 5;
const HIGH_DOLLARS_PER_CREATOR = 50;

export function dollarsPerCreator(
  budgetRemainingCents: number,
  creatorCount: number,
): number {
  const creators = Math.max(creatorCount, 1);
  return budgetRemainingCents / 100 / creators;
}

export function classifyHealth(campaign: ParsedCampaign): HealthBadge {
  const remainingDollars = campaign.budgetRemainingCents / 100;
  const perCreator = dollarsPerCreator(
    campaign.budgetRemainingCents,
    campaign.creatorCount,
  );

  const isZombie =
    campaign.acceptingClips &&
    (remainingDollars < ZOMBIE_REMAINING_THRESHOLD_CENTS / 100 ||
      campaign.percentUsed > ZOMBIE_PERCENT_USED);

  if (isZombie) {
    return "ZOMBIE";
  }

  if (
    campaign.creatorCount >= CROWDED_MIN_CREATORS &&
    perCreator < CROWDED_DOLLARS_PER_CREATOR
  ) {
    return "CROWDED";
  }

  return "HEALTHY";
}

export function isHighDollarsPerCreator(
  budgetRemainingCents: number,
  creatorCount: number,
): boolean {
  return (
    dollarsPerCreator(budgetRemainingCents, creatorCount) >=
    HIGH_DOLLARS_PER_CREATOR
  );
}

export function computeBurnRate(snapshots: SnapshotRow[]): BurnRateResult {
  if (snapshots.length < 2) {
    return { kind: "needs_snapshots", message: "Needs 2+ snapshots" };
  }

  const sorted = [...snapshots].sort(
    (a, b) => a.captured_at.getTime() - b.captured_at.getTime(),
  );
  const earliest = sorted[0];
  const latest = sorted[sorted.length - 1];
  const elapsedMs = latest.captured_at.getTime() - earliest.captured_at.getTime();
  if (elapsedMs <= 0) {
    return { kind: "needs_snapshots", message: "Needs 2+ snapshots" };
  }

  const spentCents =
    earliest.budget_remaining_cents - latest.budget_remaining_cents;
  if (spentCents <= 0) {
    return { kind: "needs_snapshots", message: "Needs 2+ snapshots" };
  }

  const elapsedDays = elapsedMs / (1000 * 60 * 60 * 24);
  const dollarsPerDay = spentCents / 100 / elapsedDays;
  const daysToEmpty = latest.budget_remaining_cents / 100 / dollarsPerDay;

  return {
    kind: "computed",
    dollarsPerDay,
    daysToEmpty,
  };
}

export function launchAgeDays(launchDateIso: string | null, now = new Date()): number | null {
  if (!launchDateIso) {
    return null;
  }
  const launch = new Date(launchDateIso);
  if (Number.isNaN(launch.getTime())) {
    return null;
  }
  const diff = now.getTime() - launch.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}
import type { CashTimeline, PayoutReceipt, PlatformPayout } from "@/lib/types";

export const CREATOR_FEE_RATE = 0.1;

export function creatorFeeLabel(): string {
  return `minus ${CREATOR_FEE_RATE * 100}% fee`;
}
const CPM_EARNING_DAYS = 7;
const HOLD_DAYS = 3;
const WITHDRAW_BUSINESS_DAYS_MIN = 3;
const WITHDRAW_BUSINESS_DAYS_MAX = 5;

export function selectPayoutRate(
  payouts: PlatformPayout[],
  primaryRateCentsPer1k: number,
): PlatformPayout | null {
  if (payouts.length === 0) {
    if (primaryRateCentsPer1k <= 0) {
      return null;
    }
    return {
      platform: "unknown",
      rateCentsPer1k: primaryRateCentsPer1k,
      minPayoutCents: 0,
      maxPayoutCents: Number.MAX_SAFE_INTEGER,
    };
  }
  return payouts.reduce((best, current) =>
    current.rateCentsPer1k > best.rateCentsPer1k ? current : best,
  );
}

export function calculatePayoutReceipt(
  expectedViews: number,
  payouts: PlatformPayout[],
  primaryRateCentsPer1k: number,
): PayoutReceipt {
  const selected = selectPayoutRate(payouts, primaryRateCentsPer1k);
  const rateCents =
    selected?.rateCentsPer1k && selected.rateCentsPer1k > 0
      ? selected.rateCentsPer1k
      : primaryRateCentsPer1k;

  const minCents = selected?.minPayoutCents ?? 0;
  const maxCents = selected?.maxPayoutCents ?? Number.MAX_SAFE_INTEGER;

  const grossDollars = (expectedViews / 1000) * (rateCents / 100);
  const afterClampDollars = Math.min(
    maxCents / 100,
    Math.max(minCents / 100, grossDollars),
  );
  const creatorFeeDollars = afterClampDollars * CREATOR_FEE_RATE;
  const netTakeHomeDollars = afterClampDollars - creatorFeeDollars;

  return {
    expectedViews,
    ratePer1kDollars: rateCents / 100,
    grossDollars,
    afterClampDollars,
    creatorFeeDollars,
    netTakeHomeDollars,
    minPayoutDollars: minCents / 100,
    maxPayoutDollars: maxCents / 100,
  };
}

function addCalendarDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function addBusinessDays(date: Date, days: number): Date {
  const copy = new Date(date);
  let remaining = days;
  while (remaining > 0) {
    copy.setUTCDate(copy.getUTCDate() + 1);
    const day = copy.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return copy;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function calculateCashTimeline(start: Date = new Date()): CashTimeline {
  const today = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
  );
  const earningPeriodEnds = addCalendarDays(today, CPM_EARNING_DAYS);
  const holdEnds = addCalendarDays(earningPeriodEnds, HOLD_DAYS);
  const earliestBank = addBusinessDays(holdEnds, WITHDRAW_BUSINESS_DAYS_MIN);
  const latestBank = addBusinessDays(holdEnds, WITHDRAW_BUSINESS_DAYS_MAX);

  return {
    today: formatDate(today),
    earningPeriodEnds: formatDate(earningPeriodEnds),
    holdEnds: formatDate(holdEnds),
    earliestBank: formatDate(earliestBank),
    latestBank: formatDate(latestBank),
  };
}
export type Platform =
  | "tiktok"
  | "instagram"
  | "youtube"
  | "x"
  | "facebook"
  | string;

export interface PlatformPayout {
  platform: Platform;
  rateCentsPer1k: number;
  minPayoutCents: number;
  maxPayoutCents: number;
}

export interface GeoRateTier {
  countries: string[];
  label: string;
  platform: Platform;
  rateCentsPer1k: number;
}

export interface GeoRates {
  tiers: GeoRateTier[];
  restOfWorld: { platform: Platform; rateCentsPer1k: number }[];
}

export interface ParsedCampaign {
  id: string;
  url: string;
  title: string;
  brandName: string | null;
  statusCode: string;
  statusLabel: string;
  acceptingClips: boolean;
  geoPriced: boolean;
  payouts: PlatformPayout[];
  primaryRateCentsPer1k: number;
  budgetTotalCents: number;
  budgetSpentCents: number;
  budgetRemainingCents: number;
  percentUsed: number;
  creatorCount: number;
  launchDate: string | null;
  listedAt: string | null;
  geoRates: GeoRates | null;
}

export type HealthBadge = "ZOMBIE" | "CROWDED" | "HEALTHY";

export type BurnRateResult =
  | {
      kind: "computed";
      dollarsPerDay: number;
      daysToEmpty: number;
    }
  | {
      kind: "needs_snapshots";
      message: "Needs 2+ snapshots";
    };

export interface SnapshotRow {
  captured_at: Date;
  budget_remaining_cents: number;
}

export interface PayoutReceipt {
  expectedViews: number;
  ratePer1kDollars: number;
  grossDollars: number;
  afterClampDollars: number;
  creatorFeeDollars: number;
  netTakeHomeDollars: number;
  minPayoutDollars: number;
  maxPayoutDollars: number;
}

export interface CashTimeline {
  today: string;
  earningPeriodEnds: string;
  holdEnds: string;
  earliestBank: string;
  latestBank: string;
}
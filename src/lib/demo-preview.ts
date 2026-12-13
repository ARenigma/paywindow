import type { CampaignIndexRow } from "@/lib/db";
import { classifyHealth, dollarsPerCreator } from "@/lib/health";
import { calculateCashTimeline, calculatePayoutReceipt } from "@/lib/payout";
import type { ParsedCampaign } from "@/lib/types";

/** Synthetic pool shown when the index DB is empty — numbers are illustrative only. */
export const DEMO_CAMPAIGN: ParsedCampaign = {
  id: "00000000-0000-4000-8000-000000000demo",
  url: "https://contentrewards.com/c/campaigns/00000000-0000-4000-8000-000000000demo",
  title: "Skincare brand — UGC clips",
  brandName: "Example brand",
  statusCode: "active",
  statusLabel: "Accepting clips",
  acceptingClips: true,
  geoPriced: false,
  payouts: [
    {
      platform: "tiktok",
      rateCentsPer1k: 800,
      minPayoutCents: 0,
      maxPayoutCents: 5_000,
    },
    {
      platform: "instagram",
      rateCentsPer1k: 800,
      minPayoutCents: 0,
      maxPayoutCents: 5_000,
    },
  ],
  primaryRateCentsPer1k: 800,
  budgetTotalCents: 50_000_00,
  budgetSpentCents: 33_000_00,
  budgetRemainingCents: 17_000_00,
  percentUsed: 66,
  creatorCount: 128,
  launchDate: null,
  listedAt: null,
  geoRates: null,
};

export interface ClientInspectPayload {
  campaign: ParsedCampaign;
  analytics: {
    health: ReturnType<typeof classifyHealth>;
    dollarsPerCreator: number;
    launchAgeDays: number | null;
    burnRate: { kind: "needs_snapshots"; message: "Needs 2+ snapshots" };
  };
  payout: {
    receipt: ReturnType<typeof calculatePayoutReceipt>;
    timeline: ReturnType<typeof calculateCashTimeline>;
  };
  isDemo: boolean;
}

export function demoIndexRow(): CampaignIndexRow {
  const health = classifyHealth(DEMO_CAMPAIGN);
  return {
    id: DEMO_CAMPAIGN.id,
    title: DEMO_CAMPAIGN.title,
    status_label: DEMO_CAMPAIGN.statusLabel,
    accepting_clips: DEMO_CAMPAIGN.acceptingClips,
    primary_rate_cents_per_1k: DEMO_CAMPAIGN.primaryRateCentsPer1k,
    budget_total_cents: DEMO_CAMPAIGN.budgetTotalCents,
    budget_remaining_cents: DEMO_CAMPAIGN.budgetRemainingCents,
    percent_used: DEMO_CAMPAIGN.percentUsed,
    creator_count: DEMO_CAMPAIGN.creatorCount,
    dollars_per_creator: dollarsPerCreator(
      DEMO_CAMPAIGN.budgetRemainingCents,
      DEMO_CAMPAIGN.creatorCount,
    ),
    health_badge: health,
    geo_priced: false,
    captured_at: new Date().toISOString(),
    url: DEMO_CAMPAIGN.url,
  };
}

export function buildClientInspectPayload(
  campaign: ParsedCampaign,
  expectedViews: number,
  isDemo: boolean,
): ClientInspectPayload {
  const receipt = calculatePayoutReceipt(
    expectedViews,
    campaign.payouts,
    campaign.primaryRateCentsPer1k,
  );
  return {
    campaign,
    analytics: {
      health: classifyHealth(campaign),
      dollarsPerCreator: dollarsPerCreator(
        campaign.budgetRemainingCents,
        campaign.creatorCount,
      ),
      launchAgeDays: null,
      burnRate: { kind: "needs_snapshots", message: "Needs 2+ snapshots" },
    },
    payout: {
      receipt,
      timeline: calculateCashTimeline(),
    },
    isDemo,
  };
}
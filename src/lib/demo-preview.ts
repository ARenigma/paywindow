import type { CampaignIndexRow } from "@/lib/db";
import { classifyHealth, dollarsPerCreator } from "@/lib/health";
import { calculateCashTimeline, calculatePayoutReceipt } from "@/lib/payout";
import type { ParsedCampaign } from "@/lib/types";

const demoUrl = (slug: string) =>
  `https://contentrewards.com/c/campaigns/00000000-0000-4000-8000-${slug.padEnd(12, "0")}`;

/** Synthetic pools when the index DB is empty — illustrative numbers only. */
export const DEMO_CAMPAIGNS: readonly ParsedCampaign[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    url: demoUrl("000000000001"),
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
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    url: demoUrl("000000000002"),
    title: "Gaming clips — highlight edits",
    brandName: "Example game",
    statusCode: "active",
    statusLabel: "Accepting clips",
    acceptingClips: true,
    geoPriced: false,
    payouts: [
      {
        platform: "tiktok",
        rateCentsPer1k: 350,
        minPayoutCents: 0,
        maxPayoutCents: 30_100,
      },
    ],
    primaryRateCentsPer1k: 350,
    budgetTotalCents: 80_000_00,
    budgetSpentCents: 24_000_00,
    budgetRemainingCents: 600_00,
    percentUsed: 58,
    creatorCount: 50,
    launchDate: null,
    listedAt: null,
    geoRates: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    url: demoUrl("000000000003"),
    title: "Crypto threads — nearly tapped out",
    brandName: "Example sponsor",
    statusCode: "active",
    statusLabel: "Accepting clips",
    acceptingClips: true,
    geoPriced: false,
    payouts: [
      {
        platform: "tiktok",
        rateCentsPer1k: 300,
        minPayoutCents: 0,
        maxPayoutCents: 2_000,
      },
    ],
    primaryRateCentsPer1k: 300,
    budgetTotalCents: 20_000_00,
    budgetSpentCents: 19_200_00,
    budgetRemainingCents: 800_00,
    percentUsed: 96,
    creatorCount: 64,
    launchDate: null,
    listedAt: null,
    geoRates: null,
  },
] as const;

/** @deprecated Use {@link DEMO_CAMPAIGNS}[0] */
export const DEMO_CAMPAIGN = DEMO_CAMPAIGNS[0];

export const DEMO_CAMPAIGN_BY_URL = new Map(
  DEMO_CAMPAIGNS.map((campaign) => [campaign.url, campaign]),
);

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

export function campaignToIndexRow(campaign: ParsedCampaign): CampaignIndexRow {
  const health = classifyHealth(campaign);
  return {
    id: campaign.id,
    title: campaign.title,
    status_label: campaign.statusLabel,
    accepting_clips: campaign.acceptingClips,
    primary_rate_cents_per_1k: campaign.primaryRateCentsPer1k,
    budget_total_cents: campaign.budgetTotalCents,
    budget_remaining_cents: campaign.budgetRemainingCents,
    percent_used: campaign.percentUsed,
    creator_count: campaign.creatorCount,
    dollars_per_creator: dollarsPerCreator(
      campaign.budgetRemainingCents,
      campaign.creatorCount,
    ),
    health_badge: health,
    geo_priced: false,
    captured_at: new Date().toISOString(),
    url: campaign.url,
  };
}

export function demoIndexRows(): CampaignIndexRow[] {
  return DEMO_CAMPAIGNS.map(campaignToIndexRow);
}

/** @deprecated Use {@link demoIndexRows} */
export function demoIndexRow(): CampaignIndexRow {
  return campaignToIndexRow(DEMO_CAMPAIGN);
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
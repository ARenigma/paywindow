import { NextResponse } from "next/server";
import { inspectBodySchema } from "@/lib/api-schemas";
import { parseCampaignUrl } from "@/lib/campaign-url";
import {
  getLatestSnapshotsForCampaign,
  hasDatabase,
  upsertCampaignSnapshot,
} from "@/lib/db";
import { fetchAndParseCampaign } from "@/lib/fetch-campaign";
import {
  classifyHealth,
  computeBurnRate,
  dollarsPerCreator,
  launchAgeDays,
} from "@/lib/health";
import { calculateCashTimeline, calculatePayoutReceipt } from "@/lib/payout";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = inspectBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const validatedUrl = parseCampaignUrl(parsed.data.url);
  if (!validatedUrl) {
    return NextResponse.json(
      { error: "URL must be https://contentrewards.com/c/campaigns/<uuid>" },
      { status: 400 },
    );
  }

  try {
    const campaign = await fetchAndParseCampaign(validatedUrl.uuid);

    if (hasDatabase()) {
      await upsertCampaignSnapshot(campaign);
    }

    const snapshots = hasDatabase()
      ? await getLatestSnapshotsForCampaign(campaign.id)
      : [];

    const expectedViews = parsed.data.expectedViews ?? 100_000;
    const receipt = calculatePayoutReceipt(
      expectedViews,
      campaign.payouts,
      campaign.primaryRateCentsPer1k,
    );
    const timeline = calculateCashTimeline();
    const health = classifyHealth(campaign);
    const burnRate = computeBurnRate(snapshots);

    return NextResponse.json({
      campaign,
      analytics: {
        health,
        dollarsPerCreator: dollarsPerCreator(
          campaign.budgetRemainingCents,
          campaign.creatorCount,
        ),
        launchAgeDays: launchAgeDays(campaign.launchDate),
        burnRate,
      },
      payout: {
        receipt,
        timeline,
      },
      storage: {
        databaseConfigured: hasDatabase(),
        snapshotCount: snapshots.length,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to inspect campaign";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
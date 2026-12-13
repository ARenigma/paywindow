import { neon } from "@neondatabase/serverless";
import type { GeoRates, ParsedCampaign } from "@/lib/types";

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }
  return neon(url);
}

export interface CampaignIndexRow {
  id: string;
  title: string;
  status_label: string;
  accepting_clips: boolean;
  primary_rate_cents_per_1k: number;
  budget_total_cents: number;
  budget_remaining_cents: number;
  percent_used: number;
  creator_count: number;
  dollars_per_creator: number;
  health_badge: string;
  geo_priced: boolean;
  captured_at: string;
  url: string;
}

export async function upsertCampaignSnapshot(campaign: ParsedCampaign): Promise<void> {
  const sql = getSql();
  await sql`
    INSERT INTO campaigns (id, url, title, brand_name, updated_at)
    VALUES (
      ${campaign.id},
      ${campaign.url},
      ${campaign.title},
      ${campaign.brandName},
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      url = EXCLUDED.url,
      title = EXCLUDED.title,
      brand_name = EXCLUDED.brand_name,
      updated_at = NOW()
  `;

  await sql`
    INSERT INTO campaign_snapshots (
      campaign_id,
      status_code,
      status_label,
      accepting_clips,
      geo_priced,
      primary_rate_cents_per_1k,
      budget_total_cents,
      budget_spent_cents,
      budget_remaining_cents,
      percent_used,
      creator_count,
      launch_date,
      payouts,
      geo_rates
    ) VALUES (
      ${campaign.id},
      ${campaign.statusCode},
      ${campaign.statusLabel},
      ${campaign.acceptingClips},
      ${campaign.geoPriced},
      ${campaign.primaryRateCentsPer1k},
      ${campaign.budgetTotalCents},
      ${campaign.budgetSpentCents},
      ${campaign.budgetRemainingCents},
      ${campaign.percentUsed},
      ${campaign.creatorCount},
      ${campaign.launchDate},
      ${JSON.stringify(campaign.payouts)},
      ${campaign.geoRates ? JSON.stringify(campaign.geoRates) : null}
    )
  `;
}

export async function getLatestSnapshotsForCampaign(
  campaignId: string,
  limit = 30,
): Promise<{ captured_at: Date; budget_remaining_cents: number }[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT captured_at, budget_remaining_cents
    FROM campaign_snapshots
    WHERE campaign_id = ${campaignId}
    ORDER BY captured_at DESC
    LIMIT ${limit}
  `;
  return rows.map((row) => ({
    captured_at: new Date(row.captured_at as string),
    budget_remaining_cents: Number(row.budget_remaining_cents),
  }));
}

export async function listLatestCampaignIndex(): Promise<CampaignIndexRow[]> {
  const sql = getSql();
  const rows = await sql`
    SELECT DISTINCT ON (c.id)
      c.id,
      c.url,
      c.title,
      s.status_label,
      s.accepting_clips,
      s.primary_rate_cents_per_1k,
      s.budget_total_cents,
      s.budget_remaining_cents,
      s.percent_used,
      s.creator_count,
      s.geo_priced,
      s.captured_at,
      CASE
        WHEN s.accepting_clips AND (
          s.budget_remaining_cents < 50000 OR s.percent_used > 85
        ) THEN 'ZOMBIE'
        WHEN s.creator_count >= 5 AND (
          (s.budget_remaining_cents::float / 100) / GREATEST(s.creator_count, 1)
        ) < 15 THEN 'CROWDED'
        ELSE 'HEALTHY'
      END AS health_badge,
      ((s.budget_remaining_cents::float / 100) / GREATEST(s.creator_count, 1)) AS dollars_per_creator
    FROM campaigns c
    INNER JOIN campaign_snapshots s ON s.campaign_id = c.id
    ORDER BY c.id, s.captured_at DESC
  `;

  return rows.map((row) => ({
    id: String(row.id),
    url: String(row.url),
    title: String(row.title),
    status_label: String(row.status_label),
    accepting_clips: Boolean(row.accepting_clips),
    primary_rate_cents_per_1k: Number(row.primary_rate_cents_per_1k),
    budget_total_cents: Number(row.budget_total_cents),
    budget_remaining_cents: Number(row.budget_remaining_cents),
    percent_used: Number(row.percent_used),
    creator_count: Number(row.creator_count),
    geo_priced: Boolean(row.geo_priced),
    captured_at: new Date(row.captured_at as string).toISOString(),
    health_badge: String(row.health_badge),
    dollars_per_creator: Number(row.dollars_per_creator),
  }));
}

export async function insertEvent(input: {
  eventType: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  metadata: Record<string, unknown>;
}): Promise<void> {
  const sql = getSql();
  await sql`
    INSERT INTO events (
      event_type,
      utm_source,
      utm_medium,
      utm_campaign,
      utm_content,
      metadata
    ) VALUES (
      ${input.eventType},
      ${input.utmSource},
      ${input.utmMedium},
      ${input.utmCampaign},
      ${input.utmContent},
      ${JSON.stringify(input.metadata)}
    )
  `;
}

export async function insertWaitlistEntry(input: {
  email: string;
  campaignUrl: string | null;
}): Promise<void> {
  const sql = getSql();
  await sql`
    INSERT INTO waitlist (email, campaign_url)
    VALUES (${input.email}, ${input.campaignUrl})
    ON CONFLICT (email) DO UPDATE SET
      campaign_url = COALESCE(EXCLUDED.campaign_url, waitlist.campaign_url),
      updated_at = NOW()
  `;
}

export type { GeoRates };
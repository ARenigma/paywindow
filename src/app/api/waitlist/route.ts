import { NextResponse } from "next/server";
import { waitlistBodySchema } from "@/lib/api-schemas";
import { parseCampaignUrl } from "@/lib/campaign-url";
import { hasDatabase, insertWaitlistEntry } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = waitlistBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const rawUrl = parsed.data.campaignUrl?.trim();
  let campaignUrl: string | null = null;
  if (rawUrl) {
    const validated = parseCampaignUrl(rawUrl);
    if (!validated) {
      return NextResponse.json(
        { error: "campaignUrl must be a valid Content Rewards campaign URL" },
        { status: 400 },
      );
    }
    campaignUrl = validated.canonicalUrl;
  }

  if (!hasDatabase()) {
    return NextResponse.json(
      { error: "Waitlist storage is not configured" },
      { status: 503 },
    );
  }

  try {
    await insertWaitlistEntry({
      email: parsed.data.email.toLowerCase(),
      campaignUrl,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save waitlist entry";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
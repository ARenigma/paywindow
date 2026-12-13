import { NextResponse } from "next/server";
import { hasDatabase, listLatestCampaignIndex } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  if (!hasDatabase()) {
    return NextResponse.json({
      databaseConfigured: false,
      campaigns: [],
    });
  }

  try {
    const campaigns = await listLatestCampaignIndex();
    return NextResponse.json({
      databaseConfigured: true,
      campaigns,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load campaign index";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
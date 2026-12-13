import { NextResponse } from "next/server";
import { eventBodySchema } from "@/lib/api-schemas";
import { hasDatabase, insertEvent } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = eventBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  if (!hasDatabase()) {
    return NextResponse.json({ ok: true, stored: false });
  }

  try {
    await insertEvent({
      eventType: parsed.data.eventType,
      utmSource: parsed.data.utmSource ?? null,
      utmMedium: parsed.data.utmMedium ?? null,
      utmCampaign: parsed.data.utmCampaign ?? null,
      utmContent: parsed.data.utmContent ?? null,
      metadata: parsed.data.metadata ?? {},
    });
    return NextResponse.json({ ok: true, stored: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to store event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
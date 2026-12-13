"use client";

import { useEffect } from "react";

function getUtmParams(): Record<string, string | null> {
  if (typeof window === "undefined") {
    return {};
  }
  const params = new URLSearchParams(window.location.search);
  return {
    utmSource: params.get("utm_source"),
    utmMedium: params.get("utm_medium"),
    utmCampaign: params.get("utm_campaign"),
    utmContent: params.get("utm_content"),
  };
}

export async function trackEvent(
  eventType:
    | "page_view"
    | "inspect_campaign"
    | "calculate_payout"
    | "pro_alert_click"
    | "waitlist_submit",
  metadata: Record<string, unknown> = {},
): Promise<void> {
  const utm = getUtmParams();
  await fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventType,
      ...utm,
      metadata,
    }),
  });
}

export function AnalyticsTracker() {
  useEffect(() => {
    void trackEvent("page_view");
  }, []);

  return null;
}
import { z } from "zod";

export const inspectBodySchema = z.object({
  url: z.string().min(1).max(2048),
  expectedViews: z.number().int().min(0).max(1_000_000_000).optional(),
});

export const eventBodySchema = z.object({
  eventType: z.enum([
    "page_view",
    "inspect_campaign",
    "calculate_payout",
    "pro_alert_click",
    "waitlist_submit",
  ]),
  utmSource: z.string().max(256).optional().nullable(),
  utmMedium: z.string().max(256).optional().nullable(),
  utmCampaign: z.string().max(256).optional().nullable(),
  utmContent: z.string().max(256).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const waitlistBodySchema = z.object({
  email: z.string().email().max(320),
  campaignUrl: z.string().max(2048).optional().nullable(),
});
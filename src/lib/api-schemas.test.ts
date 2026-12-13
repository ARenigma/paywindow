import { describe, expect, it } from "vitest";
import {
  eventBodySchema,
  inspectBodySchema,
  waitlistBodySchema,
} from "@/lib/api-schemas";

describe("API schema validation", () => {
  it("validates inspect body", () => {
    const ok = inspectBodySchema.safeParse({
      url: "https://contentrewards.com/c/campaigns/000c62fd-0761-40d7-bb07-b828fddf80b8",
      expectedViews: 100000,
    });
    expect(ok.success).toBe(true);
    const bad = inspectBodySchema.safeParse({ url: "" });
    expect(bad.success).toBe(false);
  });

  it("validates event body", () => {
    const ok = eventBodySchema.safeParse({
      eventType: "page_view",
      metadata: { path: "/" },
    });
    expect(ok.success).toBe(true);
    const bad = eventBodySchema.safeParse({ eventType: "unknown" });
    expect(bad.success).toBe(false);
  });

  it("validates waitlist body", () => {
    const ok = waitlistBodySchema.safeParse({
      email: "clipper@example.com",
      campaignUrl: null,
    });
    expect(ok.success).toBe(true);
    const bad = waitlistBodySchema.safeParse({ email: "not-an-email" });
    expect(bad.success).toBe(false);
  });
});
import { describe, expect, it } from "vitest";
import { classifyHealth, computeBurnRate } from "@/lib/health";
import type { ParsedCampaign } from "@/lib/types";

function baseCampaign(overrides: Partial<ParsedCampaign>): ParsedCampaign {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    url: "https://contentrewards.com/c/campaigns/00000000-0000-0000-0000-000000000001",
    title: "Test",
    brandName: null,
    statusCode: "active",
    statusLabel: "Accepting clips",
    acceptingClips: true,
    geoPriced: false,
    payouts: [],
    primaryRateCentsPer1k: 100,
    budgetTotalCents: 100_000,
    budgetSpentCents: 0,
    budgetRemainingCents: 100_000,
    percentUsed: 0,
    creatorCount: 0,
    launchDate: null,
    listedAt: null,
    geoRates: null,
    ...overrides,
  };
}

describe("classifyHealth", () => {
  it("flags zombie traps when accepting clips with low remaining budget", () => {
    const badge = classifyHealth(
      baseCampaign({ budgetRemainingCents: 40_000, percentUsed: 60 }),
    );
    expect(badge).toBe("ZOMBIE");
  });

  it("flags crowded pools when per-creator dilution is high", () => {
    const badge = classifyHealth(
      baseCampaign({
        budgetRemainingCents: 50_100,
        creatorCount: 50,
        percentUsed: 50,
      }),
    );
    expect(badge).toBe("CROWDED");
  });

  it("returns healthy otherwise", () => {
    const badge = classifyHealth(
      baseCampaign({
        budgetRemainingCents: 80_000,
        creatorCount: 2,
        percentUsed: 20,
      }),
    );
    expect(badge).toBe("HEALTHY");
  });
});

describe("computeBurnRate", () => {
  it("requires at least two snapshots", () => {
    expect(computeBurnRate([]).kind).toBe("needs_snapshots");
    expect(
      computeBurnRate([
        { captured_at: new Date("2026-01-01"), budget_remaining_cents: 1000 },
      ]).kind,
    ).toBe("needs_snapshots");
  });

  it("computes spend velocity from snapshots", () => {
    const result = computeBurnRate([
      {
        captured_at: new Date("2026-01-01T00:00:00.000Z"),
        budget_remaining_cents: 10_000,
      },
      {
        captured_at: new Date("2026-01-03T00:00:00.000Z"),
        budget_remaining_cents: 8_000,
      },
    ]);
    expect(result.kind).toBe("computed");
    if (result.kind === "computed") {
      expect(result.dollarsPerDay).toBeCloseTo(10);
      expect(result.daysToEmpty).toBeCloseTo(8);
    }
  });
});
import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  calculateCashTimeline,
  calculatePayoutReceipt,
} from "@/lib/payout";

describe("calculatePayoutReceipt", () => {
  const payouts = [
    {
      platform: "tiktok",
      rateCentsPer1k: 125,
      minPayoutCents: 125,
      maxPayoutCents: 10_000,
    },
  ];

  it("applies min/max clamping and 10% creator fee", () => {
    const receipt = calculatePayoutReceipt(10_000, payouts, 125);
    expect(receipt.grossDollars).toBeCloseTo(12.5);
    expect(receipt.afterClampDollars).toBeCloseTo(12.5);
    expect(receipt.creatorFeeDollars).toBeCloseTo(1.25);
    expect(receipt.netTakeHomeDollars).toBeCloseTo(11.25);
  });

  it("clamps to max payout", () => {
    const receipt = calculatePayoutReceipt(10_000_000, payouts, 125);
    expect(receipt.afterClampDollars).toBe(100);
    expect(receipt.netTakeHomeDollars).toBe(90);
  });
});

describe("calculateCashTimeline", () => {
  it("computes earliest and latest bank dates from UTC start", () => {
    const start = new Date("2026-01-05T15:00:00.000Z");
    const timeline = calculateCashTimeline(start);
    expect(timeline.today).toBe("Jan 5, 2026");
    expect(timeline.earningPeriodEnds).toBe("Jan 12, 2026");
    expect(timeline.holdEnds).toBe("Jan 15, 2026");
    expect(timeline.earliestBank).toBe("Jan 20, 2026");
    expect(timeline.latestBank).toBe("Jan 22, 2026");
  });
});

describe("addBusinessDays", () => {
  it("skips weekends", () => {
    const friday = new Date("2026-01-09T00:00:00.000Z");
    const result = addBusinessDays(friday, 1);
    expect(result.toISOString().slice(0, 10)).toBe("2026-01-12");
  });
});
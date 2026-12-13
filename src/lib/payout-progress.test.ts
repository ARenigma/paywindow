import { describe, expect, it } from "vitest";
import { payoutPower, viewsTierLabel } from "@/lib/payout-progress";
import type { PayoutReceipt } from "@/lib/types";

const baseReceipt: PayoutReceipt = {
  expectedViews: 100_000,
  ratePer1kDollars: 8,
  grossDollars: 800,
  afterClampDollars: 50,
  creatorFeeDollars: 5,
  netTakeHomeDollars: 45,
  minPayoutDollars: 0,
  maxPayoutDollars: 50,
};

describe("payoutPower", () => {
  it("fills toward max net take-home", () => {
    const power = payoutPower(baseReceipt);
    expect(power.fill).toBeCloseTo(1, 2);
    expect(power.capped).toBe(true);
    expect(power.tierLabel).toBe("Viral");
  });

  it("labels view tiers", () => {
    expect(viewsTierLabel(1_000_000)).toBe("Legend clip");
    expect(viewsTierLabel(5_000)).toBe("Warming up");
  });
});
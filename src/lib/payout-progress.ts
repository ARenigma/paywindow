import { CREATOR_FEE_RATE } from "@/lib/payout";
import type { PayoutReceipt } from "@/lib/types";

export interface PayoutPower {
  /** 0–1 progress toward max per-clip take-home */
  fill: number;
  /** 0–1 how hard views are pushing against the per-clip cap (gross vs max) */
  capped: boolean;
  tierLabel: string;
}

const VIEW_TIERS = [
  { views: 1_000_000, label: "Legend clip" },
  { views: 500_000, label: "Mega hit" },
  { views: 100_000, label: "Viral" },
  { views: 50_000, label: "Solid" },
  { views: 10_000, label: "Starter" },
] as const;

export function viewsTierLabel(views: number): string {
  for (const tier of VIEW_TIERS) {
    if (views >= tier.views) {
      return tier.label;
    }
  }
  return "Warming up";
}

export function payoutPower(receipt: PayoutReceipt): PayoutPower {
  const maxNet =
    Math.max(receipt.maxPayoutDollars * (1 - CREATOR_FEE_RATE), 0.01) || 0.01;
  const fill = Math.min(1, receipt.netTakeHomeDollars / maxNet);
  const capped = receipt.grossDollars > receipt.afterClampDollars;

  return {
    fill,
    capped,
    tierLabel: viewsTierLabel(receipt.expectedViews),
  };
}
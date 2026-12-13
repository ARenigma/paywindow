"use client";

import type { PayoutPower } from "@/lib/payout-progress";

export function PayoutMeter({ power }: { power: PayoutPower }) {
  const pct = Math.round(power.fill * 100);

  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground/90">
          Clip power
          <span className="ml-1.5 font-bold tabular-nums text-lime">{pct}%</span>
        </span>
        <span className="rounded-full bg-white/8 px-2 py-0.5 font-bold text-muted">
          {power.tierLabel}
        </span>
      </div>
      <div
        className="meter-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress toward max per-clip payout"
      >
        <div
          className={`meter-fill ${power.fill >= 0.99 ? "meter-fill-maxed" : ""}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {power.capped && (
        <p className="mt-1.5 text-[11px] font-medium text-amber">
          You hit the per-clip cap — more views won’t raise this number.
        </p>
      )}
    </div>
  );
}
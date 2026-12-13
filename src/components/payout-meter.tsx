"use client";

import type { PayoutPower } from "@/lib/payout-progress";

const RING_RADIUS = 22;
const RING_C = 2 * Math.PI * RING_RADIUS;

export function PayoutMeter({ power }: { power: PayoutPower }) {
  const pct = Math.round(power.fill * 100);
  const dash = (power.fill * RING_C).toFixed(2);

  return (
    <div className="mt-5">
      <div className="flex items-start gap-4">
        <div className="meter-ring shrink-0 sm:hidden" aria-hidden>
          <svg width="52" height="52" viewBox="0 0 52 52">
            <circle
              cx="26"
              cy="26"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="5"
            />
            <circle
              cx="26"
              cy="26"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--lime)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${RING_C}`}
              transform="rotate(-90 26 26)"
              className={power.fill >= 0.99 ? "meter-ring-maxed" : ""}
            />
          </svg>
          <span className="meter-ring-label">{pct}%</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-foreground/90">
              Clip power
              <span className="ml-1.5 hidden font-bold tabular-nums text-lime sm:inline">
                {pct}%
              </span>
            </span>
            <span className="tier-pill rounded-full px-2.5 py-1 font-bold text-foreground">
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
              style={{ transform: `scaleX(${power.fill})` }}
            />
          </div>
          <p
            className={`meter-cap-hint mt-1.5 text-[11px] font-medium text-amber ${
              power.capped ? "" : "meter-cap-hint-empty"
            }`}
            aria-live="polite"
          >
            {power.capped
              ? "You hit the per-clip cap — more views won’t raise this number."
              : "\u00a0"}
          </p>
        </div>
      </div>
    </div>
  );
}
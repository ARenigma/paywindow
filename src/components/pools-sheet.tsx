"use client";

import { HealthBadgePill } from "@/components/health-badge";
import {
  SegmentedControl,
  type SegmentOption,
} from "@/components/segmented-control";
import { SheetRoot } from "@/components/sheet-root";
import type { CampaignIndexRow } from "@/lib/db";
import { formatUsd, formatUsdPer1k } from "@/lib/format";
import type { HealthBadge } from "@/lib/types";

export type FilterKey = "all" | "worth" | "skip";

const FILTER_OPTIONS: readonly SegmentOption<FilterKey>[] = [
  { value: "all", label: "All" },
  { value: "worth", label: "Worth it" },
  { value: "skip", label: "Skip" },
];

export function PoolsPanel({
  campaigns,
  filter,
  setFilter,
  activePoolId,
  onSelect,
  indexHint,
  className = "",
}: {
  campaigns: CampaignIndexRow[];
  filter: FilterKey;
  setFilter: (value: FilterKey) => void;
  activePoolId: string | null;
  onSelect: (url: string) => void;
  indexHint?: string | null;
  className?: string;
}) {
  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div className="mb-3 flex shrink-0 flex-col gap-2.5">
        <div>
          <h2 className="section-feed-title font-display text-lg font-bold md:text-xl">
            Live pools
          </h2>
          {indexHint ? (
            <p className="mt-1 text-[11px] text-muted">{indexHint}</p>
          ) : null}
        </div>
        <SegmentedControl
          className="segmented-filters w-full"
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter pools"
        />
      </div>
      <ul className="pools-scroll min-h-[8rem] flex-1 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
        {campaigns.length === 0 ? (
          <li className="surface-card rounded-2xl px-4 py-8 text-center">
            <p className="text-sm font-semibold text-foreground">No pools here</p>
            <p className="mt-1.5 text-[12px] text-muted">
              Try another filter or refresh the index.
            </p>
          </li>
        ) : null}
        {campaigns.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              onClick={() => onSelect(row.url)}
              className={`feed-card surface-card touch-target btn-press w-full rounded-2xl p-3.5 text-left hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime md:p-4 ${activePoolId === row.id ? "feed-card-active" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium leading-snug">{row.title}</p>
                <HealthBadgePill
                  badge={row.health_badge as HealthBadge}
                  className="shrink-0"
                />
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <p className="text-muted">Left</p>
                  <p className="mt-0.5 font-semibold tabular-nums">
                    {formatUsd(row.budget_remaining_cents / 100, 0)}
                  </p>
                </div>
                <div>
                  <p className="text-muted">Rate</p>
                  <p className="mt-0.5 font-semibold tabular-nums">
                    {formatUsdPer1k(row.primary_rate_cents_per_1k)}
                  </p>
                </div>
                <div>
                  <p className="text-muted">Per clip</p>
                  <p className="mt-0.5 font-semibold tabular-nums">
                    {formatUsd(row.dollars_per_creator, 0)}
                  </p>
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PoolsSheet({
  open,
  onClose,
  campaigns,
  filter,
  setFilter,
  activePoolId,
  onSelect,
  indexHint,
}: {
  open: boolean;
  onClose: () => void;
  campaigns: CampaignIndexRow[];
  filter: FilterKey;
  setFilter: (value: FilterKey) => void;
  activePoolId: string | null;
  onSelect: (url: string) => void;
  indexHint?: string | null;
}) {
  return (
    <SheetRoot
      open={open}
      onClose={onClose}
      labelledBy="pools-sheet-title"
      panelClassName="sheet-panel-pools flex max-h-[min(88svh,720px)] w-full max-w-lg flex-col rounded-t-[1.75rem] p-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-h-[min(80svh,640px)] sm:rounded-3xl sm:p-6"
    >
      <div className="sheet-handle sm:hidden" aria-hidden />
      <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
        <h3 id="pools-sheet-title" className="font-display text-lg font-bold">
          Pick a pool
        </h3>
        <button
          type="button"
          className="btn-press touch-target rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:text-foreground"
          onClick={onClose}
        >
          Done
        </button>
      </div>
      <PoolsPanel
        campaigns={campaigns}
        filter={filter}
        setFilter={setFilter}
        activePoolId={activePoolId}
        onSelect={(url) => {
          onSelect(url);
          onClose();
        }}
        indexHint={indexHint}
        className="min-h-0 flex-1"
      />
    </SheetRoot>
  );
}
"use client";

import { useCallback, useMemo, useState } from "react";
import { trackEvent } from "@/components/analytics-tracker";
import { HealthBadgePill } from "@/components/health-badge";
import type { CampaignIndexRow } from "@/lib/db";
import {
  formatCompactNumber,
  formatPercent,
  formatUsd,
  formatUsdPer1k,
} from "@/lib/format";
import type { HealthBadge, ParsedCampaign } from "@/lib/types";

type FilterKey =
  | "all"
  | "zombie"
  | "healthy"
  | "high_per_creator"
  | "country_gated";

interface InspectResponse {
  campaign: ParsedCampaign;
  analytics: {
    health: HealthBadge;
    dollarsPerCreator: number;
    launchAgeDays: number | null;
    burnRate:
      | { kind: "computed"; dollarsPerDay: number; daysToEmpty: number }
      | { kind: "needs_snapshots"; message: "Needs 2+ snapshots" };
  };
  payout: {
    receipt: {
      expectedViews: number;
      ratePer1kDollars: number;
      grossDollars: number;
      afterClampDollars: number;
      creatorFeeDollars: number;
      netTakeHomeDollars: number;
      minPayoutDollars: number;
      maxPayoutDollars: number;
    };
    timeline: {
      today: string;
      earningPeriodEnds: string;
      holdEnds: string;
      earliestBank: string;
      latestBank: string;
    };
  };
}

const VIEW_PRESETS = [
  { label: "10K", value: 10_000 },
  { label: "50K", value: 50_000 },
  { label: "100K", value: 100_000 },
  { label: "500K", value: 500_000 },
  { label: "1M", value: 1_000_000 },
] as const;

interface PayWindowAppProps {
  initialCampaigns: CampaignIndexRow[];
  databaseConfigured: boolean;
}

export function PayWindowApp({
  initialCampaigns,
  databaseConfigured,
}: PayWindowAppProps) {
  const [campaignUrl, setCampaignUrl] = useState("");
  const [expectedViews, setExpectedViews] = useState(100_000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectResponse | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistUrl, setWaitlistUrl] = useState("");
  const [waitlistMessage, setWaitlistMessage] = useState<string | null>(null);
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);

  const inspect = useCallback(async (url: string, views: number) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, expectedViews: views }),
      });
      const payload = (await response.json()) as InspectResponse & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Inspect failed");
      }
      setResult(payload);
      void trackEvent("inspect_campaign", { campaignId: payload.campaign.id });
      void trackEvent("calculate_payout", {
        campaignId: payload.campaign.id,
        expectedViews: views,
      });
    } catch (inspectError) {
      const message =
        inspectError instanceof Error ? inspectError.message : "Inspect failed";
      setError(message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const filteredCampaigns = useMemo(() => {
    return initialCampaigns.filter((row) => {
      switch (filter) {
        case "zombie":
          return row.health_badge === "ZOMBIE";
        case "healthy":
          return row.health_badge === "HEALTHY";
        case "high_per_creator":
          return row.dollars_per_creator >= 50;
        case "country_gated":
          return row.geo_priced;
        default:
          return true;
      }
    });
  }, [filter, initialCampaigns]);

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void inspect(campaignUrl, expectedViews);
  };

  const submitWaitlist = async (event: React.FormEvent) => {
    event.preventDefault();
    setWaitlistSubmitting(true);
    setWaitlistMessage(null);
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: waitlistEmail,
          campaignUrl: waitlistUrl || result?.campaign.url || null,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Waitlist submit failed");
      }
      setWaitlistMessage(
        "You're on the early-access waitlist. We'll email you before pools drain.",
      );
      void trackEvent("waitlist_submit", {
        emailDomain: waitlistEmail.split("@")[1] ?? "",
      });
    } catch (submitError) {
      const message =
        submitError instanceof Error
          ? submitError.message
          : "Waitlist submit failed";
      setWaitlistMessage(message);
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  const campaign = result?.campaign;
  const analytics = result?.analytics;
  const receipt = result?.payout.receipt;
  const timeline = result?.payout.timeline;

  return (
    <div className="min-h-dvh bg-canvas text-foreground">
      <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
        <header className="mb-10 flex flex-col gap-4 md:mb-14 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">
              Independent analytics
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight md:text-5xl">
              PayWindow
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted md:text-base">
              Real net payout, hold timeline, and budget health for Content Rewards
              clippers — before you ship another clip.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted">
            <span className="font-mono text-foreground">Live inspector</span> always works.
            {!databaseConfigured && (
              <p className="mt-1">
                Connect <code className="font-mono text-foreground">DATABASE_URL</code> and run{" "}
                <code className="font-mono text-foreground">npm run snapshot</code> to populate the daily index.
              </p>
            )}
          </div>
        </header>

        <section className="mb-12 rounded-2xl border border-border bg-card p-5 md:p-8">
          <form onSubmit={onSubmit} className="space-y-5">
            <div>
              <label className="block text-sm text-muted" htmlFor="campaign-url">
                Campaign URL
              </label>
              <input
                id="campaign-url"
                value={campaignUrl}
                onChange={(event) => setCampaignUrl(event.target.value)}
                placeholder="https://contentrewards.com/c/campaigns/…"
                className="mt-2 w-full rounded-xl border border-border bg-canvas px-4 py-3 font-mono text-sm outline-none ring-emerald/30 focus:ring"
              />
            </div>

            <div>
              <label className="block text-sm text-muted" htmlFor="expected-views">
                Expected views per clip
              </label>
              <input
                id="expected-views"
                type="number"
                min={0}
                value={expectedViews}
                onChange={(event) => setExpectedViews(Number(event.target.value))}
                className="mt-2 w-full rounded-xl border border-border bg-canvas px-4 py-3 font-mono text-sm tabular-nums outline-none ring-emerald/30 focus:ring md:max-w-xs"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {VIEW_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setExpectedViews(preset.value)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs tabular-nums transition ${
                      expectedViews === preset.value
                        ? "border-emerald/50 bg-emerald/10 text-emerald"
                        : "border-border bg-canvas text-muted hover:text-foreground"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !campaignUrl.trim()}
              className="inline-flex items-center justify-center rounded-xl bg-emerald px-5 py-3 text-sm font-medium text-black transition hover:bg-emerald/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Inspecting…" : "Inspect & calculate net payout"}
            </button>
            {error && (
              <p className="text-sm text-crimson" role="alert">
                {error}
              </p>
            )}
          </form>

          {campaign && analytics && receipt && timeline && (
            <div className="mt-8 grid gap-5 border-t border-border pt-8 lg:grid-cols-2">
              <CardInspectorLeft
                campaign={campaign}
                analytics={analytics}
              />
              <CardReceipt receipt={receipt} timeline={timeline} />
            </div>
          )}
        </section>

        <IndexSection
          databaseConfigured={databaseConfigured}
          initialCampaigns={initialCampaigns}
          filteredCampaigns={filteredCampaigns}
          filter={filter}
          setFilter={setFilter}
          onRowClick={(url) => {
            setCampaignUrl(url);
            void inspect(url, expectedViews);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />

        <section className="mb-16 rounded-2xl border border-border bg-card p-6 md:flex md:items-center md:justify-between md:gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              Early access waitlist
            </p>
            <h3 className="mt-1 font-display text-xl font-semibold">
              $9/mo Pro — Alert me before a pool drains
            </h3>
            <p className="mt-2 max-w-xl text-sm text-muted">
              Join the waitlist for budget-drain alerts on watched campaigns. No payment today —
              this is an early-access list, not Stripe checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setWaitlistOpen(true);
              void trackEvent("pro_alert_click");
            }}
            className="mt-4 rounded-xl border border-emerald/40 bg-emerald/10 px-5 py-3 text-sm font-medium text-emerald md:mt-0"
          >
            Join Pro waitlist
          </button>
        </section>

        <footer className="border-t border-border pt-6 text-xs text-muted">
          PayWindow is an independent analytics tool and is not affiliated with Content Rewards or Whop.
        </footer>
      </div>

      {waitlistOpen && (
        <WaitlistModal
          waitlistEmail={waitlistEmail}
          setWaitlistEmail={setWaitlistEmail}
          waitlistUrl={waitlistUrl}
          setWaitlistUrl={setWaitlistUrl}
          placeholderUrl={result?.campaign.url}
          waitlistMessage={waitlistMessage}
          waitlistSubmitting={waitlistSubmitting}
          onClose={() => setWaitlistOpen(false)}
          onSubmit={submitWaitlist}
        />
      )}
    </div>
  );
}

function CardInspectorLeft({
  campaign,
  analytics,
}: {
  campaign: ParsedCampaign;
  analytics: InspectResponse["analytics"];
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">{campaign.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {campaign.statusLabel}
            {analytics.launchAgeDays !== null
              ? ` · ${analytics.launchAgeDays}d live`
              : ""}
          </p>
        </div>
        <HealthBadgePill badge={analytics.health} />
      </div>

      <div className="rounded-xl border border-border bg-canvas p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span>Budget health</span>
          <span className="font-mono tabular-nums">
            {formatUsd(campaign.budgetRemainingCents / 100)} left /{" "}
            {formatUsd(campaign.budgetTotalCents / 100)}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald to-amber"
            style={{ width: `${Math.min(100, campaign.percentUsed)}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
          <span className="font-mono tabular-nums">
            {formatPercent(campaign.percentUsed)} used
          </span>
          <span className="font-mono tabular-nums">
            ${analytics.dollarsPerCreator.toFixed(2)}/creator
          </span>
          <span className="font-mono tabular-nums">
            {analytics.burnRate.kind === "computed"
              ? `${formatUsd(analytics.burnRate.dollarsPerDay)}/day · ~${analytics.burnRate.daysToEmpty.toFixed(1)}d to empty`
              : analytics.burnRate.message}
          </span>
        </div>
      </div>

      <div className="grid gap-2 text-sm">
        <p className="text-muted">Platform rates (before fees)</p>
        {campaign.payouts.map((payout) => (
          <div
            key={payout.platform}
            className="flex items-center justify-between rounded-lg border border-border bg-canvas px-3 py-2"
          >
            <span className="capitalize">{payout.platform}</span>
            <span className="font-mono tabular-nums">
              {formatUsdPer1k(payout.rateCentsPer1k)}
            </span>
          </div>
        ))}
      </div>

      {campaign.geoRates && campaign.geoRates.tiers.length > 0 && (
        <div className="rounded-xl border border-border bg-canvas p-4">
          <p className="mb-2 text-sm text-muted">Country-gated tiers</p>
          <div className="space-y-2 text-xs">
            {campaign.geoRates.tiers.slice(0, 6).map((tier) => (
              <div
                key={`${tier.platform}-${tier.label}-${tier.countries.join("-")}`}
                className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0"
              >
                <span className="text-muted">
                  {tier.platform.toUpperCase()} · {tier.label} ({tier.countries.join(", ")})
                </span>
                <span className="font-mono tabular-nums">
                  {tier.rateCentsPer1k > 0
                    ? formatUsdPer1k(tier.rateCentsPer1k)
                    : "Not paid"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CardReceipt({
  receipt,
  timeline,
}: {
  receipt: InspectResponse["payout"]["receipt"];
  timeline: InspectResponse["payout"]["timeline"];
}) {
  return (
    <div className="rounded-xl border border-border bg-canvas p-5">
      <h3 className="font-display text-lg font-semibold">Net payout receipt</h3>
      <div className="mt-4 space-y-2 font-mono text-sm tabular-nums">
        <ReceiptLine
          label="Expected views"
          value={formatCompactNumber(receipt.expectedViews)}
        />
        <ReceiptLine
          label="Gross payout (CPM)"
          value={formatUsd(receipt.grossDollars)}
        />
        <ReceiptLine
          label="After min/max clamp"
          value={formatUsd(receipt.afterClampDollars)}
        />
        <ReceiptLine
          label="10% creator fee"
          value={`-${formatUsd(receipt.creatorFeeDollars)}`}
        />
        <ReceiptLine
          label="Net take-home"
          value={formatUsd(receipt.netTakeHomeDollars)}
          emphasize
        />
      </div>
      <p className="mt-3 text-xs text-muted">
        Min/max per clip: {formatUsd(receipt.minPayoutDollars)} –{" "}
        {formatUsd(receipt.maxPayoutDollars)}
      </p>

      <h4 className="mt-6 text-sm font-medium">Earliest cash-in-bank timeline</h4>
      <ol className="mt-2 space-y-1 text-xs text-muted">
        <li>Today · {timeline.today}</li>
        <li>7-day CPM earning period ends · {timeline.earningPeriodEnds}</li>
        <li>3-day hold ends · {timeline.holdEnds}</li>
        <li>
          Whop withdrawal (3–5 business days) · {timeline.earliestBank} –{" "}
          {timeline.latestBank}
        </li>
      </ol>

      <div className="mt-6 rounded-xl border border-amber/30 bg-amber/10 p-4 text-xs text-amber">
        <p className="font-medium">Rule traps</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>30-minute post-to-submit deadline after your clip goes live.</li>
          <li>Rejected clips cannot be resubmitted — double-check requirements first.</li>
        </ul>
      </div>
    </div>
  );
}

function ReceiptLine({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={emphasize ? "text-emerald" : "text-muted"}>{label}</span>
      <span className={emphasize ? "text-emerald" : ""}>{value}</span>
    </div>
  );
}

function IndexSection({
  databaseConfigured,
  initialCampaigns,
  filteredCampaigns,
  filter,
  setFilter,
  onRowClick,
}: {
  databaseConfigured: boolean;
  initialCampaigns: CampaignIndexRow[];
  filteredCampaigns: CampaignIndexRow[];
  filter: FilterKey;
  setFilter: (value: FilterKey) => void;
  onRowClick: (url: string) => void;
}) {
  return (
    <section className="mb-12">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h2 className="font-display text-2xl font-semibold">Daily campaign index</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["zombie", "Zombie Traps"],
              ["healthy", "Healthy Pools"],
              ["high_per_creator", "High $/Creator"],
              ["country_gated", "Country-Gated"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg border px-3 py-1.5 text-xs ${
                filter === key
                  ? "border-foreground/30 bg-foreground/10 text-foreground"
                  : "border-border text-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!databaseConfigured ? (
        <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
          No snapshot database yet. Paste any live campaign URL above, or configure Neon and run the snapshotter to backfill the public index.
        </div>
      ) : initialCampaigns.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
          Database is connected but empty. Run{" "}
          <code className="font-mono text-foreground">npm run migrate</code> then{" "}
          <code className="font-mono text-foreground">npm run snapshot -- --limit=25</code> to seed rows.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
              <tr>
                {[
                  "Campaign",
                  "Status",
                  "$/1K",
                  "Budget left / total",
                  "% used",
                  "Creators",
                  "$/creator",
                  "Health",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredCampaigns.map((row) => (
                <tr
                  key={row.id}
                  className="cursor-pointer border-b border-border/70 transition hover:bg-white/[0.03]"
                  onClick={() => onRowClick(row.url)}
                >
                  <td className="max-w-[220px] px-4 py-3 font-medium">{row.title}</td>
                  <td className="px-4 py-3 text-muted">{row.status_label}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {formatUsdPer1k(row.primary_rate_cents_per_1k)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums">
                    {formatUsd(row.budget_remaining_cents / 100)} /{" "}
                    {formatUsd(row.budget_total_cents / 100)}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {formatPercent(row.percent_used)}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">{row.creator_count}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {formatUsd(row.dollars_per_creator)}
                  </td>
                  <td className="px-4 py-3">
                    <HealthBadgePill badge={row.health_badge} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function WaitlistModal({
  waitlistEmail,
  setWaitlistEmail,
  waitlistUrl,
  setWaitlistUrl,
  placeholderUrl,
  waitlistMessage,
  waitlistSubmitting,
  onClose,
  onSubmit,
}: {
  waitlistEmail: string;
  setWaitlistEmail: (value: string) => void;
  waitlistUrl: string;
  setWaitlistUrl: (value: string) => void;
  placeholderUrl?: string;
  waitlistMessage: string | null;
  waitlistSubmitting: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 md:items-center">
      <form
        className="w-full max-w-md rounded-2xl border border-border bg-card p-6"
        onSubmit={onSubmit}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h4 className="font-display text-lg font-semibold">Pro alert waitlist</h4>
            <p className="mt-1 text-xs text-muted">Early access only · no charge yet</p>
          </div>
          <button
            type="button"
            className="text-muted hover:text-foreground"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <label className="block text-xs text-muted" htmlFor="waitlist-email">
          Email
        </label>
        <input
          id="waitlist-email"
          type="email"
          required
          value={waitlistEmail}
          onChange={(event) => setWaitlistEmail(event.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm outline-none ring-emerald/30 focus:ring"
        />
        <label className="mt-3 block text-xs text-muted" htmlFor="waitlist-campaign">
          Campaign to watch (optional)
        </label>
        <input
          id="waitlist-campaign"
          value={waitlistUrl}
          onChange={(event) => setWaitlistUrl(event.target.value)}
          placeholder={placeholderUrl ?? "https://contentrewards.com/c/campaigns/…"}
          className="mt-1 w-full rounded-xl border border-border bg-canvas px-3 py-2 font-mono text-xs outline-none ring-emerald/30 focus:ring"
        />
        {waitlistMessage && <p className="mt-3 text-xs text-muted">{waitlistMessage}</p>}
        <button
          type="submit"
          disabled={waitlistSubmitting}
          className="mt-4 w-full rounded-xl bg-emerald px-4 py-2.5 text-sm font-medium text-black disabled:opacity-50"
        >
          {waitlistSubmitting ? "Saving…" : "Join waitlist"}
        </button>
      </form>
    </div>
  );
}
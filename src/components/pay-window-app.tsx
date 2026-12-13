"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { trackEvent } from "@/components/analytics-tracker";
import { CelebrationBurst } from "@/components/celebration-burst";
import { HealthBadgePill } from "@/components/health-badge";
import { JackpotFlash } from "@/components/jackpot-flash";
import { PayoutMeter } from "@/components/payout-meter";
import { QuestStrip } from "@/components/quest-strip";
import { useAnimatedNumber } from "@/hooks/use-animated-number";
import { useHaptics } from "@/hooks/use-haptics";
import { formatBankWindowShort } from "@/lib/bank-window";
import type { CampaignIndexRow } from "@/lib/db";
import {
  DEMO_CAMPAIGN,
  buildClientInspectPayload,
  demoIndexRow,
  type ClientInspectPayload,
} from "@/lib/demo-preview";
import {
  formatCompactNumber,
  formatUsd,
  formatUsdPer1k,
} from "@/lib/format";
import { classifyHealth, dollarsPerCreator } from "@/lib/health";
import { payoutPower } from "@/lib/payout-progress";
import { calculatePayoutReceipt, creatorFeeLabel } from "@/lib/payout";
import type { HealthBadge, ParsedCampaign } from "@/lib/types";
import { verdictCheer, verdictForHealth } from "@/lib/verdict";

type FilterKey = "all" | "worth" | "skip";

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
  payout: ClientInspectPayload["payout"];
}

const VIEW_PRESETS = [
  { label: "10K", value: 10_000 },
  { label: "50K", value: 50_000 },
  { label: "100K", value: 100_000 },
  { label: "500K", value: 500_000 },
  { label: "1M", value: 1_000_000 },
] as const;

const SLIDER_MIN = 5_000;
const SLIDER_MAX = 2_000_000;

function viewsToSlider(views: number): number {
  const clamped = Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, views));
  const ratio = Math.log(clamped / SLIDER_MIN) / Math.log(SLIDER_MAX / SLIDER_MIN);
  return Math.round(ratio * 100);
}

function sliderToViews(position: number): number {
  const t = position / 100;
  const raw = SLIDER_MIN * Math.pow(SLIDER_MAX / SLIDER_MIN, t);
  return Math.round(raw / 500) * 500;
}

function payoutStoryLine(receipt: InspectResponse["payout"]["receipt"]): string {
  let line = `${formatCompactNumber(receipt.expectedViews)} views → ${formatUsd(receipt.grossDollars)} gross`;
  if (receipt.grossDollars !== receipt.afterClampDollars) {
    line += ` → capped at ${formatUsd(receipt.afterClampDollars)}`;
  }
  line += ` → ${creatorFeeLabel()}`;
  return line;
}

function toInspectResponse(demo: ClientInspectPayload): InspectResponse {
  return {
    campaign: demo.campaign,
    analytics: demo.analytics,
    payout: demo.payout,
  };
}

interface PayWindowAppProps {
  initialCampaigns: CampaignIndexRow[];
  databaseConfigured: boolean;
}

export function PayWindowApp({
  initialCampaigns,
  databaseConfigured,
}: PayWindowAppProps) {
  const heroRef = useRef<HTMLDivElement>(null);
  const bootedRef = useRef(false);

  const [campaignUrl, setCampaignUrl] = useState("");
  const [expectedViews, setExpectedViews] = useState(100_000);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectResponse | null>(null);
  const [isDemo, setIsDemo] = useState(initialCampaigns.length === 0);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistUrl, setWaitlistUrl] = useState("");
  const [waitlistMessage, setWaitlistMessage] = useState<string | null>(null);
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [activePoolId, setActivePoolId] = useState<string | null>(null);
  const [celebrateBurst, setCelebrateBurst] = useState(false);
  const [floatingDelta, setFloatingDelta] = useState<number | null>(null);
  const [jackpotFlash, setJackpotFlash] = useState(false);
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const prevNetRef = useRef<number | null>(null);
  const wasMaxedRef = useRef(false);
  const haptics = useHaptics();

  const triggerBurst = useCallback(() => {
    setCelebrateBurst(true);
    window.setTimeout(() => setCelebrateBurst(false), 800);
  }, []);

  const triggerCelebrate = useCallback(() => {
    triggerBurst();
    haptics.success();
  }, [haptics, triggerBurst]);

  const inspect = useCallback(async (url: string, views: number) => {
    if (!url.trim()) {
      return;
    }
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
        throw new Error(payload.error ?? "Could not load that pool");
      }
      setResult(payload);
      setIsDemo(false);
      setActivePoolId(payload.campaign.id);
      triggerCelebrate();
      void trackEvent("inspect_campaign", { campaignId: payload.campaign.id });
      void trackEvent("calculate_payout", {
        campaignId: payload.campaign.id,
        expectedViews: views,
      });
    } catch (inspectError) {
      const message =
        inspectError instanceof Error
          ? inspectError.message
          : "Could not load that pool";
      setError(message);
      setResult(null);
      haptics.error();
    } finally {
      setLoading(false);
    }
  }, [haptics, triggerCelebrate]);

  const applyDemo = useCallback((views: number) => {
    const demo = buildClientInspectPayload(DEMO_CAMPAIGN, views, true);
    setResult(toInspectResponse(demo));
    setIsDemo(true);
    setCampaignUrl(DEMO_CAMPAIGN.url);
    setActivePoolId(DEMO_CAMPAIGN.id);
  }, []);

  const selectPool = useCallback(
    (url: string, views: number) => {
      setCampaignUrl(url);
      if (url === DEMO_CAMPAIGN.url) {
        applyDemo(views);
        return;
      }
      void inspect(url, views);
    },
    [applyDemo, inspect],
  );

  useEffect(() => {
    if (bootedRef.current) {
      return;
    }
    bootedRef.current = true;

    if (initialCampaigns.length > 0) {
      selectPool(initialCampaigns[0].url, expectedViews);
    } else {
      applyDemo(expectedViews);
    }
    // Boot only once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const live = useMemo(() => {
    if (!result) {
      return null;
    }
    const receipt = calculatePayoutReceipt(
      expectedViews,
      result.campaign.payouts,
      result.campaign.primaryRateCentsPer1k,
    );
    return {
      campaign: result.campaign,
      analytics: {
        ...result.analytics,
        health: classifyHealth(result.campaign),
        dollarsPerCreator: dollarsPerCreator(
          result.campaign.budgetRemainingCents,
          result.campaign.creatorCount,
        ),
      },
      payout: { ...result.payout, receipt },
    };
  }, [result, expectedViews]);

  const feedSource = useMemo(() => {
    return initialCampaigns.length > 0 ? initialCampaigns : [demoIndexRow()];
  }, [initialCampaigns]);

  const filteredCampaigns = useMemo(() => {
    return feedSource.filter((row) => {
      const badge = row.health_badge as HealthBadge;
      switch (filter) {
        case "worth":
          return badge === "HEALTHY";
        case "skip":
          return badge === "ZOMBIE";
        default:
          return true;
      }
    });
  }, [feedSource, filter]);

  const scrollToHero = () => {
    heroRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    haptics.medium();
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
          campaignUrl: waitlistUrl || live?.campaign.url || null,
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Waitlist submit failed");
      }
      setWaitlistSuccess(true);
      setWaitlistMessage("You're on the list. We'll text or email before this pool dries up.");
      haptics.success();
      void trackEvent("waitlist_submit", {
        emailDomain: waitlistEmail.split("@")[1] ?? "",
      });
    } catch (submitError) {
      const message =
        submitError instanceof Error
          ? submitError.message
          : "Waitlist submit failed";
      setWaitlistMessage(message);
      haptics.error();
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  const receipt = live?.payout.receipt;
  const timeline = live?.payout.timeline;
  const campaign = live?.campaign;
  const analytics = live?.analytics;

  const verdictTone = analytics
    ? verdictForHealth(analytics.health).tone
    : "worth";
  const power = receipt ? payoutPower(receipt) : null;
  const netTakeHome = receipt?.netTakeHomeDollars;

  useEffect(() => {
    if (netTakeHome === undefined) {
      return;
    }
    const prev = prevNetRef.current;
    if (prev !== null && netTakeHome > prev + 0.5) {
      setFloatingDelta(netTakeHome - prev);
      haptics.light();
      const timer = window.setTimeout(() => setFloatingDelta(null), 900);
      prevNetRef.current = netTakeHome;
      return () => window.clearTimeout(timer);
    }
    prevNetRef.current = netTakeHome;
  }, [haptics, netTakeHome]);

  useEffect(() => {
    if (!power) {
      return;
    }
    if (power.fill >= 0.99 && !wasMaxedRef.current) {
      wasMaxedRef.current = true;
      setJackpotFlash(true);
      triggerBurst();
      haptics.jackpot();
      window.setTimeout(() => setJackpotFlash(false), 1100);
    }
    if (power.fill < 0.92) {
      wasMaxedRef.current = false;
    }
  }, [haptics, power, triggerBurst]);

  const readyToClip = analytics?.health === "HEALTHY";

  return (
    <div className="min-h-dvh bg-canvas text-foreground">
      <div className="app-shell mx-auto max-w-lg px-4 md:max-w-2xl md:px-6 md:pt-6 lg:max-w-3xl">
        <QuestStrip
          hasPool={Boolean(result)}
          hasViews={expectedViews > 0}
          readyToClip={Boolean(readyToClip)}
        />
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="font-display text-lg font-extrabold tracking-tight md:text-xl">
            PayWindow
          </div>
          <p className="max-w-[11rem] text-right text-[11px] leading-snug text-muted md:max-w-none md:text-xs">
            Real take-home pay for clip pools
          </p>
        </header>

        <form onSubmit={onSubmit} className="mb-5 space-y-2">
          <label className="sr-only" htmlFor="campaign-url">
            Paste campaign link
          </label>
          <UrlInput
            id="campaign-url"
            value={campaignUrl}
            onChange={setCampaignUrl}
            placeholder="Paste Content Rewards link…"
          />
          <button
            type="submit"
            disabled={loading || !campaignUrl.trim()}
            className="btn-lime touch-target w-full rounded-2xl bg-lime py-3.5 text-base font-bold text-black hover:bg-lime/90 disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            {loading ? "Loading pool…" : "Check my payout"}
          </button>
          {error && (
            <p className="text-sm text-crimson" role="alert">
              {error}
            </p>
          )}
        </form>

        <section
          ref={heroRef}
          className={`hero-card scroll-mt-3 rounded-3xl bg-surface p-5 md:p-8 hero-card-${verdictTone} ${live ? "hero-card-loaded" : ""} ${loading && !live ? "hero-loading" : ""} relative overflow-hidden`}
          aria-live="polite"
        >
          <div className={`hero-ambient hero-ambient-${verdictTone}`} aria-hidden />
          <CelebrationBurst active={celebrateBurst} />
          <JackpotFlash active={jackpotFlash} />
          {live && campaign && analytics && receipt && timeline ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground/90">
                    {campaign.title}
                  </p>
                  {isDemo && (
                    <p className="mt-0.5 text-[11px] text-muted">
                      Example pool · paste a real link above
                    </p>
                  )}
                  <p className="mt-2 text-xs font-medium text-muted">
                    {verdictCheer(verdictForHealth(analytics.health).tone)}
                  </p>
                </div>
                <HealthBadgePill badge={analytics.health} size="lg" pop />
              </div>

              <p className="mt-6 text-sm font-medium text-muted">In your pocket</p>
              <p className="mt-1 font-display text-[3.25rem] font-extrabold leading-none tracking-tight tabular-nums text-lime sm:text-[4.5rem] md:text-[5.25rem]">
                <AnimatedPayoutAmount net={receipt.netTakeHomeDollars} />
                {floatingDelta !== null ? (
                  <span className="delta-pop">+{formatUsd(floatingDelta, 0)}</span>
                ) : null}
              </p>

              {power ? <PayoutMeter power={power} /> : null}

              <p className="mt-4 text-sm leading-relaxed text-muted">
                {payoutStoryLine(receipt)}{" "}
                <span className="font-semibold text-foreground">
                  = {formatUsd(receipt.netTakeHomeDollars)} in your pocket
                </span>
              </p>

              <dl className="mt-8 grid grid-cols-3 gap-3 border-t border-border pt-6">
                <StatCell
                  label="Money left in pool"
                  value={formatUsd(campaign.budgetRemainingCents / 100, 0)}
                />
                <StatCell
                  label="Per clipper"
                  value={formatUsd(analytics.dollarsPerCreator, 0)}
                  hint={
                    analytics.health === "CROWDED"
                      ? "Crowded"
                      : analytics.dollarsPerCreator >= 50
                        ? "Roomy"
                        : undefined
                  }
                />
                <StatCell
                  label="Hits your bank"
                  value={formatBankWindowShort(timeline)}
                />
              </dl>

              <CardViewsPicker
                expectedViews={expectedViews}
                setExpectedViews={setExpectedViews}
                onTick={() => haptics.selection()}
              />
            </>
          ) : (
            <div className="py-16 text-center text-sm text-muted">
              {loading ? "Crunching your payout…" : "Paste a link to see your take-home pay."}
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-xl font-bold tracking-tight md:text-2xl">
              Live pools right now
            </h2>
            <FeedFilter
              filter={filter}
              setFilter={setFilter}
            />
          </div>

          {!databaseConfigured && initialCampaigns.length === 0 && (
            <p className="mb-3 text-xs text-muted">
              Showing an example pool until the daily index is connected.
            </p>
          )}

          <ul className="space-y-3">
            {filteredCampaigns.map((row, index) => (
              <li
                key={row.id}
                className="feed-stagger"
                style={{ animationDelay: `${index * 55}ms` }}
              >
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    selectPool(row.url, expectedViews);
                    scrollToHero();
                  }}
                  className={`feed-card touch-target w-full rounded-2xl bg-surface p-4 text-left hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime active:scale-[0.98] ${activePoolId === row.id ? "feed-card-active" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-snug">{row.title}</p>
                    <HealthBadgePill badge={row.health_badge} />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-muted">Pool left</p>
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
                      <p className="text-muted">Per clipper</p>
                      <p className="mt-0.5 font-semibold tabular-nums">
                        {formatUsd(row.dollars_per_creator, 0)}
                      </p>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12 rounded-2xl bg-surface p-5 md:p-6">
          <h3 className="font-display text-lg font-bold">$9/mo Pro</h3>
          <p className="mt-2 text-sm text-muted">
            Get a text or email before a pool dries up. No charge today — just the waitlist.
          </p>
          <button
            type="button"
            onClick={() => {
              setWaitlistSuccess(false);
              haptics.light();
              setWaitlistOpen(true);
              void trackEvent("pro_alert_click");
            }}
            className="touch-target mt-4 w-full rounded-2xl border border-lime/40 py-3 text-sm font-bold text-lime transition hover:bg-lime/10 active:scale-[0.98] sm:w-auto sm:px-6"
          >
            Join waitlist
          </button>
        </section>

        <footer className="mt-10 text-center text-[11px] leading-relaxed text-muted">
          PayWindow is independent — not affiliated with Content Rewards or Whop.
        </footer>
      </div>

      {waitlistOpen && (
        <WaitlistModal
          waitlistEmail={waitlistEmail}
          setWaitlistEmail={setWaitlistEmail}
          waitlistUrl={waitlistUrl}
          setWaitlistUrl={setWaitlistUrl}
          placeholderUrl={live?.campaign.url}
          waitlistMessage={waitlistMessage}
          waitlistSuccess={waitlistSuccess}
          waitlistSubmitting={waitlistSubmitting}
          onClose={() => setWaitlistOpen(false)}
          onSubmit={submitWaitlist}
        />
      )}

      {live && receipt ? (
        <div className="mobile-cta-bar">
          <button
            type="button"
            className="btn-lime touch-target w-full rounded-2xl bg-lime py-3.5 text-base font-bold text-black active:scale-[0.98]"
            onClick={() => {
              haptics.light();
              scrollToHero();
            }}
          >
            {formatUsd(receipt.netTakeHomeDollars, 0)} in pocket — tweak views
          </button>
        </div>
      ) : null}
    </div>
  );
}

function StatCell({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-wide text-muted sm:text-[11px]">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-bold tabular-nums sm:text-base">
        {value}
        {hint ? (
          <span className="mt-0.5 block text-[10px] font-medium text-amber">{hint}</span>
        ) : null}
      </dd>
    </div>
  );
}

function UrlInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <input
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-2xl border border-border bg-canvas px-4 py-3.5 text-base outline-none ring-lime/40 transition focus:border-lime/50 focus:ring-2 sm:text-sm"
      autoComplete="off"
      inputMode="url"
    />
  );
}

function CardViewsPicker({
  expectedViews,
  setExpectedViews,
  onTick,
}: {
  expectedViews: number;
  setExpectedViews: (value: number) => void;
  onTick: () => void;
}) {
  const sliderValue = viewsToSlider(expectedViews);
  const sliderHapticRef = useRef(0);

  const bumpViews = (next: number) => {
    setExpectedViews(next);
    onTick();
  };

  const onSliderInput = (position: number) => {
    const now = Date.now();
    if (now - sliderHapticRef.current > 90) {
      sliderHapticRef.current = now;
      onTick();
    }
    setExpectedViews(sliderToViews(position));
  };

  return (
    <div className="mt-8 border-t border-border pt-6">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">If your clip gets…</p>
        <p className="text-sm font-bold tabular-nums text-lime">
          {formatCompactNumber(expectedViews)} views
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {VIEW_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => bumpViews(preset.value)}
            className={`pill-pop touch-target rounded-full px-3.5 py-2 text-xs font-bold tabular-nums active:scale-95 ${
              expectedViews === preset.value
                ? "pill-pop-active bg-lime text-black"
                : "bg-white/10 text-muted hover:text-foreground"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={sliderValue}
        onChange={(event) => onSliderInput(Number(event.target.value))}
        className="views-slider touch-target mt-5 min-h-[44px] py-3"
        style={
          {
            "--slider-progress": `${sliderValue}%`,
          } as CSSProperties
        }
        aria-label="Expected views slider"
      />
    </div>
  );
}

function FeedFilter({
  filter,
  setFilter,
}: {
  filter: FilterKey;
  setFilter: (value: FilterKey) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {(
        [
          ["all", "All"],
          ["worth", "Worth it"],
          ["skip", "Skip"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => setFilter(key)}
          className={`touch-target rounded-full px-3.5 py-2 text-xs font-semibold active:scale-95 ${
            filter === key
              ? "bg-white/12 text-foreground"
              : "text-muted hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function WaitlistModal({
  waitlistEmail,
  setWaitlistEmail,
  waitlistUrl,
  setWaitlistUrl,
  placeholderUrl,
  waitlistMessage,
  waitlistSuccess,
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
  waitlistSuccess: boolean;
  waitlistSubmitting: boolean;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center">
      <form
        className="w-full max-w-md rounded-3xl bg-surface p-6"
        onSubmit={onSubmit}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <ModalIntro />
          <button
            type="button"
            className="text-muted hover:text-foreground"
            onClick={onClose}
            aria-label="Close"
          >
            <CloseIcon />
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
          className="mt-1 w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-sm outline-none ring-lime/30 focus:ring-2"
        />
        <label className="mt-3 block text-xs text-muted" htmlFor="waitlist-campaign">
          Pool to watch (optional)
        </label>
        <input
          id="waitlist-campaign"
          value={waitlistUrl}
          onChange={(event) => setWaitlistUrl(event.target.value)}
          placeholder={placeholderUrl ?? "https://contentrewards.com/c/campaigns/…"}
          className="mt-1 w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-xs outline-none ring-lime/30 focus:ring-2"
        />
        {waitlistMessage ? (
          <p
            className={`mt-3 text-xs ${waitlistSuccess ? "waitlist-success font-semibold text-lime" : "text-muted"}`}
          >
            {waitlistMessage}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={waitlistSubmitting || waitlistSuccess}
          className="btn-lime touch-target mt-4 w-full rounded-2xl bg-lime py-3.5 text-sm font-bold text-black disabled:opacity-50 active:scale-[0.98]"
        >
          {waitlistSubmitting ? "Saving…" : waitlistSuccess ? "You're in" : "Notify me"}
        </button>
      </form>
    </div>
  );
}

function ModalIntro() {
  return (
    <div>
      <h4 className="font-display text-lg font-bold">Pro alerts</h4>
      <p className="mt-1 text-xs text-muted">Text or email when a pool is almost dry.</p>
    </div>
  );
}

function AnimatedPayoutAmount({ net }: { net: number }) {
  const animated = useAnimatedNumber(net);
  return (
    <span
      key={`anim-${Math.round(net * 100)}`}
      className="payout-settle inline-block"
    >
      {formatUsd(Math.round(animated), 0)}
    </span>
  );
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden
    >
      <path
        d="M5 5l10 10M15 5 5 15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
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
import { BrandMark } from "@/components/brand-mark";
import { HealthBadgePill } from "@/components/health-badge";
import { PayoutHeroSkeleton } from "@/components/payout-hero-skeleton";
import { PayoutMeter } from "@/components/payout-meter";
import { PoolsPanel, PoolsSheet, type FilterKey } from "@/components/pools-sheet";
import { SegmentedControl, type SegmentOption } from "@/components/segmented-control";
import { SheetRoot } from "@/components/sheet-root";
import { QuestStrip } from "@/components/quest-strip";
import { useAnimatedNumber } from "@/hooks/use-animated-number";
import { useHaptics } from "@/hooks/use-haptics";
import { formatBankWindowShort } from "@/lib/bank-window";
import type { CampaignIndexRow } from "@/lib/db";
import {
  DEMO_CAMPAIGN,
  DEMO_CAMPAIGN_BY_URL,
  buildClientInspectPayload,
  demoIndexRows,
  type ClientInspectPayload,
} from "@/lib/demo-preview";
import {
  formatCompactNumber,
  formatUsd,
} from "@/lib/format";
import { classifyHealth, dollarsPerCreator } from "@/lib/health";
import { payoutPower } from "@/lib/payout-progress";
import { calculatePayoutReceipt, creatorFeeLabel } from "@/lib/payout";
import type { HealthBadge, ParsedCampaign } from "@/lib/types";
import { verdictCheer, verdictForHealth } from "@/lib/verdict";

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

const PRESET_SEGMENTS: readonly SegmentOption<string>[] = VIEW_PRESETS.map(
  (preset) => ({
    value: String(preset.value),
    label: preset.label,
  }),
);

function closestPresetValue(views: number): number {
  let closest: number = VIEW_PRESETS[0].value;
  let closestLogDelta = Infinity;
  const logViews = Math.log(views);
  for (const preset of VIEW_PRESETS) {
    const delta = Math.abs(Math.log(preset.value) - logViews);
    if (delta < closestLogDelta) {
      closestLogDelta = delta;
      closest = preset.value;
    }
  }
  return closest;
}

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
  const [heroEnterDone, setHeroEnterDone] = useState(false);

  const [campaignUrl, setCampaignUrl] = useState("");
  const [expectedViews, setExpectedViews] = useState(100_000);
  const [viewsTouched, setViewsTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InspectResponse | null>(null);
  const [isDemo, setIsDemo] = useState(initialCampaigns.length === 0);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [poolsOpen, setPoolsOpen] = useState(false);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistUrl, setWaitlistUrl] = useState("");
  const [waitlistMessage, setWaitlistMessage] = useState<string | null>(null);
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [activePoolId, setActivePoolId] = useState<string | null>(null);
  const [heroPulse, setHeroPulse] = useState<"success" | "jackpot" | null>(null);
  const [floatingDelta, setFloatingDelta] = useState<number | null>(null);
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const prevNetRef = useRef<number | null>(null);
  const wasMaxedRef = useRef(false);
  const haptics = useHaptics();

  const triggerHeroPulse = useCallback((kind: "success" | "jackpot") => {
    setHeroPulse(kind);
    window.setTimeout(() => setHeroPulse(null), kind === "jackpot" ? 720 : 520);
  }, []);

  const triggerCelebrate = useCallback(() => {
    triggerHeroPulse("success");
    haptics.success();
  }, [haptics, triggerHeroPulse]);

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
      setViewsTouched(false);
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

  const applyDemo = useCallback((campaign: ParsedCampaign, views: number) => {
    const demo = buildClientInspectPayload(campaign, views, true);
    setResult(toInspectResponse(demo));
    setViewsTouched(false);
    setIsDemo(true);
    setCampaignUrl(campaign.url);
    setActivePoolId(campaign.id);
  }, []);

  const selectPool = useCallback(
    (url: string, views: number) => {
      setCampaignUrl(url);
      const demoCampaign = DEMO_CAMPAIGN_BY_URL.get(url);
      if (demoCampaign) {
        applyDemo(demoCampaign, views);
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
      applyDemo(DEMO_CAMPAIGN, expectedViews);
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
    return initialCampaigns.length > 0 ? initialCampaigns : demoIndexRows();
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
      triggerHeroPulse("jackpot");
      haptics.jackpot();
    }
    if (power.fill < 0.92) {
      wasMaxedRef.current = false;
    }
  }, [haptics, power, triggerHeroPulse]);

  const readyToClip = analytics?.health === "HEALTHY";

  const poolsIndexHint =
    !databaseConfigured && initialCampaigns.length === 0
      ? "Example data until the daily index is connected."
      : null;

  const pickPool = (url: string) => {
    haptics.selection();
    selectPool(url, expectedViews);
  };

  return (
    <div className="page-canvas page-noise app-frame text-foreground">
      <div className="app-frame-inner mx-auto flex h-full w-full max-w-lg flex-col md:max-w-5xl md:flex-row md:gap-6 md:px-6 md:py-5 lg:max-w-6xl">
        <div className="app-primary flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="app-topbar shrink-0 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] md:px-0">
            <div className="flex items-center justify-between gap-3">
              <BrandMark className="text-lg md:text-xl" />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="touch-target hidden rounded-full px-3 py-2 text-xs font-bold text-lime hover:bg-lime/10 md:inline-flex"
                  onClick={() => {
                    setWaitlistSuccess(false);
                    haptics.light();
                    setWaitlistOpen(true);
                    void trackEvent("pro_alert_click");
                  }}
                >
                  Pro alerts →
                </button>
                <button
                  type="button"
                  className="touch-target rounded-full px-3 py-2 text-xs font-bold text-muted hover:text-foreground md:hidden"
                  onClick={() => {
                    setWaitlistSuccess(false);
                    haptics.light();
                    setWaitlistOpen(true);
                    void trackEvent("pro_alert_click");
                  }}
                >
                  Pro
                </button>
              </div>
            </div>
            <QuestStrip
              hasPool={Boolean(result)}
              hasViews={viewsTouched}
              readyToClip={Boolean(readyToClip)}
            />
          </header>

          <main className="app-main min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 md:px-0 md:pb-2">
            <form onSubmit={onSubmit} className="mb-3">
              <label className="sr-only" htmlFor="campaign-url">
                Paste campaign link
              </label>
              <div className="flex gap-2">
                <UrlInput
                  id="campaign-url"
                  value={campaignUrl}
                  onChange={setCampaignUrl}
                  placeholder="Paste pool link…"
                  className="min-w-0 flex-1"
                />
                <button
                  type="submit"
                  disabled={loading || !campaignUrl.trim()}
                  className="btn-lime btn-press touch-target shrink-0 rounded-2xl bg-lime px-4 text-sm font-bold text-black hover:bg-lime/90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading ? "…" : "Go →"}
                </button>
              </div>
              {error ? (
                <p className="mt-2 text-sm text-crimson" role="alert">
                  {error}
                </p>
              ) : null}
            </form>

            <section
              ref={heroRef}
              className={`hero-card hero-card-compact rounded-[1.35rem] p-4 pb-5 md:rounded-3xl md:p-7 md:pb-8 hero-card-${verdictTone} ${live && !heroEnterDone ? "hero-card-loaded" : ""} ${heroPulse === "success" ? "hero-pulse-success" : ""} ${heroPulse === "jackpot" ? "hero-pulse-jackpot" : ""} relative isolate`}
              onAnimationEnd={(event) => {
                if (event.animationName === "hero-enter") {
                  setHeroEnterDone(true);
                }
              }}
              aria-live="polite"
            >
          <div className={`hero-ambient hero-ambient-${verdictTone}`} aria-hidden />
          {heroPulse === "jackpot" ? (
            <p className="sr-only" role="status">
              Max payout unlocked
            </p>
          ) : null}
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
                <HealthBadgePill badge={analytics.health} size="lg" pop className="shrink-0" />
              </div>

              <p className="mt-5 text-[12px] font-semibold tracking-wide text-muted md:mt-6">
                In your pocket
              </p>
              <p className="payout-hero-amount mt-0.5 font-display text-[2.75rem] font-extrabold leading-[0.95] tabular-nums text-lime sm:text-[4rem] md:text-[4.75rem]">
                <span className="payout-hero-amount-shell">
                  <AnimatedPayoutAmount net={receipt.netTakeHomeDollars} />
                  {floatingDelta !== null ? (
                    <span className="delta-pop" aria-hidden>
                      +{formatUsd(floatingDelta, 0)}
                    </span>
                  ) : null}
                </span>
              </p>

              <CardViewsPicker
                expectedViews={expectedViews}
                setExpectedViews={setExpectedViews}
                capped={Boolean(power?.capped)}
                onTick={() => {
                  setViewsTouched(true);
                  haptics.selection();
                }}
              />

              {power ? <PayoutMeter power={power} /> : null}

              <dl className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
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

              <details className="payout-details mt-4">
                <summary className="touch-target cursor-pointer text-xs font-semibold text-muted">
                  How we calculated this
                </summary>
                <p className="payout-story-card mt-2 text-[12px] leading-relaxed text-muted">
                  {payoutStoryLine(receipt)}{" "}
                  <span className="font-bold text-foreground">
                    = {formatUsd(receipt.netTakeHomeDollars)} in your pocket
                  </span>
                </p>
              </details>
            </>
          ) : loading ? (
            <PayoutHeroSkeleton />
          ) : (
            <EmptyHero />
          )}
        </section>

            <p className="mt-3 hidden text-center text-[10px] text-muted md:block">
              Not affiliated with Content Rewards or Whop.
            </p>
          </main>

          <nav
            className="app-dock flex shrink-0 md:hidden"
            aria-label="Quick actions"
          >
            <button
              type="button"
              className="app-dock-btn btn-press touch-target flex-1"
              onClick={() => {
                haptics.light();
                setPoolsOpen(true);
              }}
            >
              <span className="app-dock-label">Browse pools</span>
              <span className="app-dock-meta tabular-nums">
                {filteredCampaigns.length} live →
              </span>
            </button>
            {live && receipt ? (
              <span className="app-dock-pill tabular-nums text-lime" aria-hidden>
                {formatUsd(receipt.netTakeHomeDollars, 0)}
              </span>
            ) : null}
          </nav>
        </div>

        <aside className="app-pools-rail hidden min-h-0 w-full max-w-sm shrink-0 md:flex md:flex-col">
          <PoolsPanel
            campaigns={filteredCampaigns}
            filter={filter}
            setFilter={setFilter}
            activePoolId={activePoolId}
            onSelect={pickPool}
            indexHint={poolsIndexHint}
            className="surface-panel min-h-0 flex-1 rounded-3xl p-5"
          />
        </aside>
      </div>

      <PoolsSheet
        open={poolsOpen}
        onClose={() => setPoolsOpen(false)}
        campaigns={filteredCampaigns}
        filter={filter}
        setFilter={setFilter}
        activePoolId={activePoolId}
        onSelect={pickPool}
        indexHint={poolsIndexHint}
      />

      <WaitlistModal
          open={waitlistOpen}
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
    <div className="stat-tile">
      <dt className="text-[9px] font-bold uppercase tracking-wide text-muted sm:text-[10px]">
        {label}
      </dt>
      <dd className="mt-1.5 text-sm font-extrabold tabular-nums sm:text-base">
        {value}
        {hint ? (
          <span className="mt-0.5 block text-[11px] font-medium text-amber">{hint}</span>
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
  className = "",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <input
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className={`input-premium rounded-2xl px-4 py-3 text-base outline-none sm:py-3.5 sm:text-sm ${className}`}
      autoComplete="off"
      inputMode="url"
    />
  );
}

function CardViewsPicker({
  expectedViews,
  setExpectedViews,
  capped,
  onTick,
}: {
  expectedViews: number;
  setExpectedViews: (value: number) => void;
  capped: boolean;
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
    <div className="mt-4 border-t border-border pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">If your clip gets…</p>
        <p className="views-count-label text-sm font-bold tabular-nums text-lime">
          {formatCompactNumber(expectedViews)} views
        </p>
      </div>
      {capped ? (
        <p className="mt-1 text-[11px] font-medium text-amber">
          At max per-clip pay — payout won’t go higher until you pick a different pool.
        </p>
      ) : null}
      <input
        type="range"
        min={0}
        max={100}
        value={sliderValue}
        onChange={(event) => onSliderInput(Number(event.target.value))}
        className="views-slider touch-target mt-3 min-h-[44px] py-2"
        style={
          {
            "--slider-progress": `${sliderValue}%`,
          } as CSSProperties
        }
        aria-label="Expected views slider"
      />
      <SegmentedControl
        className="mt-2 w-full"
        options={PRESET_SEGMENTS}
        value={String(closestPresetValue(expectedViews))}
        isSelected={(optionValue) => expectedViews === Number(optionValue)}
        onChange={(optionValue) => bumpViews(Number(optionValue))}
        ariaLabel="Expected views presets"
      />
    </div>
  );
}

function WaitlistModal({
  open,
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
  open: boolean;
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
    <SheetRoot
      open={open}
      onClose={onClose}
      labelledBy="waitlist-title"
      panelClassName="w-full max-w-md rounded-t-[1.75rem] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
    >
      <form onSubmit={onSubmit}>
        <div className="sheet-handle sm:hidden" aria-hidden />
        <div className="mb-4 flex items-start justify-between gap-3">
          <ModalIntro />
          <button
            type="button"
            className="btn-press touch-target text-muted hover:text-foreground"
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
          className="btn-lime btn-press touch-target mt-4 w-full rounded-2xl bg-lime py-3.5 text-sm font-bold text-black disabled:opacity-50"
        >
          {waitlistSubmitting ? "Saving…" : waitlistSuccess ? "You're in" : "Notify me"}
        </button>
      </form>
    </SheetRoot>
  );
}

function ModalIntro() {
  return (
    <div>
      <h4 id="waitlist-title" className="font-display text-lg font-bold">
        Pro alerts
      </h4>
      <p className="mt-1 text-xs text-muted">Text or email when a pool is almost dry.</p>
    </div>
  );
}

function AnimatedPayoutAmount({ net }: { net: number }) {
  const animated = useAnimatedNumber(net);
  return (
    <span className="payout-amount-digits">
      {formatUsd(Math.round(animated), 0)}
    </span>
  );
}

function EmptyHero() {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="brand-gem mb-4 scale-150" aria-hidden />
      <p className="max-w-[16rem] text-sm font-medium leading-relaxed text-muted">
        Paste a pool link above or tap a live pool below to see your take-home pay.
      </p>
    </div>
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
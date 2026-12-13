import type { GeoRates, ParsedCampaign, PlatformPayout } from "@/lib/types";
import { buildCampaignFetchUrl } from "@/lib/campaign-url";

interface RawPayout {
  platform: string;
  rateCents: number;
  minPayoutCents: number;
  maxPayoutCents: number;
}

interface RawCampaignData {
  id?: string;
  name?: string;
  status?: string;
  geoPriced?: boolean;
  budgetCents?: number;
  launchDate?: string;
  listedAt?: string;
  payouts?: RawPayout[];
  cpmMinRateCents?: number;
  cpmMaxRateCents?: number;
  metrics?: {
    budgetSpentCents?: number;
    budgetProgressBps?: number;
    creatorCount?: number;
  };
  organization?: { name?: string };
}

interface RawGeoRates {
  tiers?: {
    countries?: string[];
    label?: string;
    platform?: string;
    rate?: number;
  }[];
  restOfWorld?: { platform?: string; rate?: number }[];
}

function extractFlightPayload(html: string): string {
  const chunks: string[] = [];
  const re = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    chunks.push(match[1]);
  }
  return chunks.join("");
}

function decodeEscapedJsonSlice(slice: string): string {
  return slice.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

function parseJsonObjectAt(decoded: string, key: string): unknown | null {
  const marker = `"${key}":{`;
  const keyIndex = decoded.indexOf(marker);
  if (keyIndex === -1) {
    return null;
  }

  let depth = 0;
  let start = -1;
  const from = keyIndex + key.length + 2;
  for (let i = from; i < decoded.length; i += 1) {
    const ch = decoded[i];
    if (ch === "{") {
      if (depth === 0) {
        start = i;
      }
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        return JSON.parse(decoded.slice(start, i + 1));
      }
    }
  }
  return null;
}

function findCampaignDataObject(flight: string): RawCampaignData | null {
  const anchor = flight.indexOf("budgetCents");
  if (anchor === -1) {
    return null;
  }

  const decoded = decodeEscapedJsonSlice(
    flight.slice(Math.max(0, anchor - 800), anchor + 80_000),
  );
  const data = parseJsonObjectAt(decoded, "data");
  if (data && typeof data === "object") {
    return data as RawCampaignData;
  }
  return null;
}

function findGeoRates(flight: string): GeoRates | null {
  const anchor = flight.indexOf("geoRates");
  if (anchor === -1) {
    return null;
  }

  const decoded = decodeEscapedJsonSlice(
    flight.slice(Math.max(0, anchor - 30), anchor + 12_000),
  );
  const raw = parseJsonObjectAt(decoded, "geoRates") as RawGeoRates | null;
  if (!raw) {
    return null;
  }

  const tiers = (raw.tiers ?? []).map((tier) => ({
    countries: tier.countries ?? [],
    label: tier.label ?? "Tier",
    platform: tier.platform ?? "unknown",
    rateCentsPer1k: tier.rate ?? 0,
  }));

  const restOfWorld = (raw.restOfWorld ?? []).map((row) => ({
    platform: row.platform ?? "unknown",
    rateCentsPer1k: row.rate ?? 0,
  }));

  if (tiers.length === 0 && restOfWorld.length === 0) {
    return null;
  }

  return { tiers, restOfWorld };
}

function statusLabelFromCode(status: string | undefined): string {
  switch ((status ?? "").toLowerCase()) {
    case "active":
      return "Accepting clips";
    case "paused":
      return "Paused";
    case "draft":
      return "Draft";
    case "scheduled":
      return "Scheduled";
    case "archived":
      return "Archived";
    default:
      return status ? status : "Unknown";
  }
}

function mapPayouts(raw: RawPayout[] | undefined): PlatformPayout[] {
  return (raw ?? []).map((p) => ({
    platform: p.platform,
    rateCentsPer1k: p.rateCents,
    minPayoutCents: p.minPayoutCents,
    maxPayoutCents: p.maxPayoutCents,
  }));
}

function primaryRateCents(
  payouts: PlatformPayout[],
  min: number,
  max: number,
): number {
  if (payouts.length > 0) {
    const rates = payouts.map((p) => p.rateCentsPer1k);
    return Math.max(...rates);
  }
  return max || min || 0;
}

export function parseCampaignHtml(html: string, uuid: string): ParsedCampaign {
  const flight = extractFlightPayload(html);
  const data = findCampaignDataObject(flight);
  if (!data?.budgetCents) {
    throw new Error("Unable to parse campaign data from HTML");
  }

  const payouts = mapPayouts(data.payouts);
  const spent = data.metrics?.budgetSpentCents ?? 0;
  const total = data.budgetCents;
  const remaining = Math.max(0, total - spent);
  const progressBps = data.metrics?.budgetProgressBps;
  const percentUsed =
    progressBps !== undefined
      ? progressBps / 100
      : total > 0
        ? ((total - remaining) / total) * 100
        : 0;

  const statusCode = (data.status ?? "unknown").toLowerCase();
  const statusLabel = statusLabelFromCode(data.status);
  const acceptingClips = statusCode === "active";
  const geoRates = findGeoRates(flight);
  const geoPriced = Boolean(data.geoPriced) || Boolean(geoRates);

  const id = (data.id ?? uuid).toLowerCase();
  return {
    id,
    url: buildCampaignFetchUrl(id),
    title: data.name ?? "Untitled campaign",
    brandName: data.organization?.name ?? null,
    statusCode,
    statusLabel,
    acceptingClips,
    geoPriced,
    payouts,
    primaryRateCentsPer1k: primaryRateCents(
      payouts,
      data.cpmMinRateCents ?? 0,
      data.cpmMaxRateCents ?? 0,
    ),
    budgetTotalCents: total,
    budgetSpentCents: spent,
    budgetRemainingCents: remaining,
    percentUsed,
    creatorCount: data.metrics?.creatorCount ?? 0,
    launchDate: data.launchDate ?? data.listedAt ?? null,
    listedAt: data.listedAt ?? null,
    geoRates,
  };
}
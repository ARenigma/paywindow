export function centsToDollars(cents: number): number {
  return cents / 100;
}

export function formatUsd(amount: number, fractionDigits = 2): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
}

export function formatUsdPer1k(centsPer1k: number): string {
  return `${formatUsd(centsToDollars(centsPer1k), 2)}/1K`;
}

export function formatPercent(value: number, fractionDigits = 1): string {
  return `${value.toFixed(fractionDigits)}%`;
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatPlatformLabel(platform: string): string {
  const lower = platform.toLowerCase();
  if (lower === "tiktok") return "TikTok";
  if (lower === "instagram") return "Instagram";
  if (lower === "youtube") return "YouTube";
  if (lower === "x") return "X";
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}
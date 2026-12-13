export type HapticPattern =
  | "light"
  | "selection"
  | "medium"
  | "success"
  | "jackpot"
  | "error";

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  selection: 6,
  medium: [14, 28, 14],
  success: [12, 36, 12, 36, 20],
  jackpot: [18, 32, 18, 32, 18, 48, 24, 72],
  error: [36, 28, 36],
};

export function vibrate(
  pattern: HapticPattern,
  options?: { reducedMotion?: boolean },
): void {
  if (options?.reducedMotion) {
    return;
  }
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  navigator.vibrate(PATTERNS[pattern]);
}
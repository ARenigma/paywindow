"use client";

import { useCallback, useMemo } from "react";
import { vibrate, type HapticPattern } from "@/lib/haptics";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

export function useHaptics() {
  const reducedMotion = usePrefersReducedMotion();

  const pulse = useCallback(
    (pattern: HapticPattern) => {
      vibrate(pattern, { reducedMotion });
    },
    [reducedMotion],
  );

  return useMemo(
    () => ({
      reducedMotion,
      selection: () => pulse("selection"),
      light: () => pulse("light"),
      medium: () => pulse("medium"),
      success: () => pulse("success"),
      jackpot: () => pulse("jackpot"),
      error: () => pulse("error"),
    }),
    [pulse, reducedMotion],
  );
}
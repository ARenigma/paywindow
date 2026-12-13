"use client";

import type { CSSProperties } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

const BURST_COUNT = 14;

export function CelebrationBurst({ active }: { active: boolean }) {
  const reducedMotion = usePrefersReducedMotion();
  if (!active || reducedMotion) {
    return null;
  }

  return (
    <div className="celebration-burst pointer-events-none absolute inset-0 overflow-hidden rounded-3xl" aria-hidden>
      {Array.from({ length: BURST_COUNT }, (_, index) => (
        <span
          key={index}
          className="celebration-particle"
          style={
            {
              "--i": index,
              "--angle": `${index * (360 / BURST_COUNT)}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
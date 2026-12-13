"use client";

export function JackpotFlash({ active }: { active: boolean }) {
  if (!active) {
    return null;
  }

  return (
    <div className="jackpot-flash pointer-events-none absolute inset-0 flex flex-col items-center justify-center rounded-3xl" aria-hidden>
      <p className="jackpot-label font-display text-xl font-extrabold tracking-tight text-lime sm:text-2xl">
        Max payout unlocked
      </p>
      <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-lime/80">
        Clip power 100%
      </p>
    </div>
  );
}
"use client";

export function JackpotFlash({ active }: { active: boolean }) {
  if (!active) {
    return null;
  }

  return (
    <div className="jackpot-flash pointer-events-none absolute inset-0 flex items-center justify-center rounded-3xl" aria-hidden>
      <p className="jackpot-label font-display text-lg font-extrabold tracking-tight text-lime sm:text-xl">
        Max payout unlocked
      </p>
    </div>
  );
}
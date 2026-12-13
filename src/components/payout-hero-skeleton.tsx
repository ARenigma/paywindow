"use client";

export function PayoutHeroSkeleton() {
  return (
    <div className="space-y-6 py-4" aria-busy="true" aria-label="Loading payout">
      <div className="flex justify-between gap-3">
        <div className="skeleton h-4 w-2/3 max-w-[200px] rounded-lg" />
        <div className="skeleton h-8 w-28 rounded-full" />
      </div>
      <div>
        <div className="skeleton mb-3 h-3 w-24 rounded-md" />
        <div className="skeleton h-16 w-40 rounded-xl sm:h-20" />
      </div>
      <div className="skeleton h-10 w-full rounded-full" />
      <div className="skeleton h-14 w-full rounded-2xl" />
      <div className="grid grid-cols-3 gap-2">
        <div className="skeleton h-16 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
        <div className="skeleton h-16 rounded-2xl" />
      </div>
    </div>
  );
}
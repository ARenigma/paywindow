export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="brand-gem" aria-hidden />
      <span className="font-display font-extrabold tracking-tight">PayWindow</span>
    </span>
  );
}
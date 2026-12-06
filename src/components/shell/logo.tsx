// Interim mark (a plain bench, side on) until a designer delivers the brief in replica/brand.md.
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden="true">
        <rect x="1" y="1" width="26" height="26" rx="7" className="fill-accent" />
        <path d="M6.5 11h15M10 11l-1.8 8M18 11l1.8 8" className="stroke-on-accent" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      <span className="text-lg font-extrabold tracking-tight text-text">Plainbench</span>
    </span>
  );
}

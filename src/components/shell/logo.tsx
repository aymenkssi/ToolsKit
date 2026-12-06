// Placeholder mark and wordmark until /replica-brand picks the real ones.
export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden="true">
        <rect x="1" y="1" width="26" height="26" rx="7" className="fill-accent" />
        <path d="M8 9h12M14 9v11" className="stroke-on-accent" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      <span className="text-lg font-extrabold tracking-tight text-text">ToolsKit</span>
    </span>
  );
}

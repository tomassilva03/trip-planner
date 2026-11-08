/** The app's mark: the hotel square and a line of numbered stops, as drawn on the day map. */
export function RouteMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 24" className={className} aria-hidden="true" fill="none">
      <path d="M12 12h52" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M44 12h20"
        stroke="var(--surface)"
        strokeWidth="3"
        strokeDasharray="0 6"
        strokeLinecap="round"
      />
      <rect x="2" y="3" width="18" height="18" rx="4" fill="var(--text)" />
      <path d="M8 8v8M14 8v8M8 12h6" stroke="var(--page)" strokeWidth="2" strokeLinecap="round" />
      <circle
        cx="36"
        cy="12"
        r="6"
        fill="var(--accent)"
        stroke="var(--surface)"
        strokeWidth="2.5"
      />
      <circle
        cx="62"
        cy="12"
        r="6"
        fill="var(--accent)"
        stroke="var(--surface)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

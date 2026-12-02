/** Ring icon shown instead of a product photo until real photos are uploaded. */
export function RingIcon({ color = "#8A7A9A", className = "" }: { color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden fill="none" stroke={color}>
      <circle cx="60" cy="60" r="52" strokeWidth="3" opacity="0.9" />
      <circle cx="60" cy="60" r="38" strokeWidth="3" opacity="0.7" />
      <circle cx="60" cy="60" r="24" strokeWidth="3" opacity="0.5" />
      <circle cx="60" cy="60" r="10" strokeWidth="3" opacity="0.35" />
    </svg>
  );
}

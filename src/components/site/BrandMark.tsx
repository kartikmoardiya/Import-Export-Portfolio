/** Small ring mark used next to the text logo and as the product placeholder. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="20" cy="20" r="19" fill="#4A2257" />
      <circle cx="20" cy="20" r="14" fill="#E58AA8" />
      <circle cx="20" cy="20" r="9.5" fill="#F2E8D5" />
      <circle cx="20" cy="20" r="5" fill="#E9A21B" />
    </svg>
  );
}

import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/welcome" className={`brand-lockup ${compact ? "brand-compact" : ""}`} aria-label="TripSplit home">
      <svg className="brand-symbol" viewBox="0 0 42 46" role="img" aria-label="TripSplit">
        <path d="M21 2.5c-9.4 0-17 7.3-17 16.4 0 11.6 17 25 17 25s17-13.4 17-25C38 9.8 30.4 2.5 21 2.5Z" fill="currentColor" />
        <path d="M13.2 14.2h14.2m0 0-4-4m4 4-4 4M28.8 24H14.6m0 0 4 4m-4-4 4-4" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="21" cy="19.3" r="2" fill="#e9c990" />
      </svg>
      <span className="brand-wordmark">trip<span>split</span><small>TRAVEL TOGETHER. SETTLE SMARTER.</small></span>
    </Link>
  );
}

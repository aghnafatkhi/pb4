export default function StripMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="5" y="2.75" width="14" height="18.5" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <rect x="8.25" y="6" width="7.5" height="4" rx="0.75" fill="currentColor" />
      <rect x="8.25" y="11.5" width="7.5" height="4" rx="0.75" fill="currentColor" />
      <rect x="8.25" y="17" width="7.5" height="2" rx="0.75" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

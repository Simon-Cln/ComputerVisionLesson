/** Marque Chouette : un glyphe plein et géométrique (aigrettes + deux yeux), à la manière des pictos Podium. */
export function OwlMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`owl-mark ${className}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <mask id="owl-mark-cut">
          <rect width="32" height="32" fill="#fff" />
          <circle cx="11" cy="16" r="4.6" fill="#000" />
          <circle cx="21" cy="16" r="4.6" fill="#000" />
          <path d="M16 21.2l-1.9 2.6h3.8z" fill="#000" />
        </mask>
      </defs>
      <path d="M4 4l7 5h10l7-5v18a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6z" fill="currentColor" mask="url(#owl-mark-cut)" />
      <circle cx="11.6" cy="16.4" r="1.9" fill="currentColor" />
      <circle cx="21.6" cy="16.4" r="1.9" fill="currentColor" />
    </svg>
  );
}

export default function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand-lockup ${compact ? "is-compact" : ""}`}>
      <OwlMark size={compact ? 26 : 36} className="brand-mark" />
      <span className="brand-word">VisionLab.ai</span>
      {!compact && <span className="brand-tag">atelier vision · IA · robotique</span>}
    </span>
  );
}

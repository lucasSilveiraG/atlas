/**
 * Ilustração animada da página inicial: um atlas abstrato com órbitas,
 * rosa-dos-ventos e graticule. Animação somente via CSS (respeita redução de movimento).
 */
export function AtlasHero({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden>
      <defs>
        <radialGradient id="hero-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--c-accent)" stopOpacity="0.35" />
          <stop offset="70%" stopColor="var(--c-accent)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--c-accent)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hero-planet" cx="35%" cy="35%" r="70%">
          <stop offset="0%" stopColor="var(--c-secondary)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--c-surface-3)" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="190" fill="url(#hero-glow)" />
      <g fill="none" stroke="var(--c-accent)" strokeOpacity="0.22">
        <circle cx="200" cy="200" r="170" />
        <circle cx="200" cy="200" r="130" strokeDasharray="2 6" />
        <circle cx="200" cy="200" r="90" />
        <ellipse cx="200" cy="200" rx="170" ry="60" />
        <ellipse cx="200" cy="200" rx="60" ry="170" />
        <line x1="20" y1="200" x2="380" y2="200" />
        <line x1="200" y1="20" x2="200" y2="380" />
      </g>
      {/* Rosa dos ventos */}
      <g style={{ transformOrigin: '200px 200px', animation: 'spin-slow 120s linear infinite' }}>
        <g fill="var(--c-accent)" fillOpacity="0.5">
          <path d="M200 40 L210 190 L200 200 L190 190 Z" />
          <path d="M200 360 L210 210 L200 200 L190 210 Z" fillOpacity="0.25" />
          <path d="M40 200 L190 190 L200 200 L190 210 Z" fillOpacity="0.25" />
          <path d="M360 200 L210 190 L200 200 L210 210 Z" fillOpacity="0.25" />
        </g>
        {Array.from({ length: 36 }).map((_, i) => (
          <line key={i} x1="200" y1="28" x2="200" y2={i % 9 === 0 ? 44 : 36} stroke="var(--c-accent)" strokeOpacity="0.45" transform={`rotate(${i * 10} 200 200)`} />
        ))}
      </g>
      {/* Planeta em órbita */}
      <g style={{ transformOrigin: '200px 200px', animation: 'spin-slow 40s linear infinite' }}>
        <circle cx="330" cy="200" r="14" fill="url(#hero-planet)" stroke="var(--c-secondary)" strokeOpacity="0.6" />
        <circle cx="352" cy="190" r="3" fill="var(--c-ink)" fillOpacity="0.7" />
      </g>
      <g style={{ transformOrigin: '200px 200px', animation: 'spin-slow 70s linear infinite reverse' }}>
        <circle cx="200" cy="70" r="6" fill="var(--c-accent)" />
        <circle cx="200" cy="70" r="6" fill="none" stroke="var(--c-accent)" style={{ transformOrigin: '200px 70px', animation: 'pulse-ring 3s ease-out infinite' }} />
      </g>
      <circle cx="200" cy="200" r="22" fill="var(--c-bg)" stroke="var(--c-accent)" strokeOpacity="0.7" />
      <circle cx="200" cy="200" r="5" fill="var(--c-accent)" />
    </svg>
  );
}

/**
 * Fantasy menu kit drawn entirely in code: metal-rimmed stone panels with
 * filigree corners, ribbon banners, beveled buttons, icon medallions and
 * parchment. Styles are in fantasyStyles.ts.
 */

import React from 'react';

export {useFantasyStyles} from './fantasyStyles';

// ============================================================================
// Ornaments
// ============================================================================

/** Filigree corner flourish; rotate per corner. */
function Corner({rot, style}: {rot: number; style: React.CSSProperties}) {
  return (
    <svg className="ew-corner" viewBox="0 0 34 34" style={{...style, transform: `rotate(${rot}deg)`}} aria-hidden="true">
      <path d="M3 31V11Q3 3 11 3H31" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M8 26V14q0-6 6-6h12" fill="none" stroke="currentColor" strokeWidth="1.1" opacity=".7" />
      <path d="M12 21c0-6 3-9 9-9" fill="none" stroke="currentColor" strokeWidth="1.1" opacity=".55" />
      <path d="M3 3l5 0 0 5-5 0z" fill="currentColor" transform="rotate(45 5.5 5.5)" />
      <circle cx="31" cy="3" r="1.8" fill="currentColor" />
      <circle cx="3" cy="31" r="1.8" fill="currentColor" />
    </svg>
  );
}

export type PanelTone = 'gold' | 'danger' | 'victory';

/** Ornate metal-rimmed stone panel used as every menu's frame. */
export function FantasyPanel({
  tone = 'gold',
  className = '',
  children,
}: {
  tone?: PanelTone;
  className?: string;
  children: React.ReactNode;
}) {
  const toneClass = tone === 'danger' ? ' ew-panel--danger' : tone === 'victory' ? ' ew-panel--victory' : '';
  return (
    <div className={`ew-panel${toneClass} w-full max-w-md max-h-[calc(100dvh-24px)] flex flex-col ${className}`}>
      <Corner rot={0} style={{top: 4, left: 4}} />
      <Corner rot={90} style={{top: 4, right: 4}} />
      <Corner rot={270} style={{bottom: 4, left: 4}} />
      <Corner rot={180} style={{bottom: 4, right: 4}} />
      <div className="relative overflow-y-auto overscroll-contain flex flex-col items-center px-4 sm:px-5 pt-4 pb-4 [@media(max-height:450px)]:px-3 [@media(max-height:450px)]:pt-3 [@media(max-height:450px)]:pb-3">
        {children}
      </div>
    </div>
  );
}

const BANNER_FILL: Record<PanelTone, [string, string, string]> = {
  gold: ['#9b1c1c', '#6b1010', '#3f0808'],
  danger: ['#5b1414', '#3a0b0b', '#220505'],
  victory: ['#11633f', '#0b4a2e', '#062b1b'],
};

/** Ribbon banner header with swallowtail ends; renders an <h2>. */
export function BannerHeader({
  children,
  tone = 'gold',
  as: Tag = 'h2',
  className = '',
}: {
  children: React.ReactNode;
  tone?: PanelTone;
  as?: 'h1' | 'h2';
  className?: string;
}) {
  const [hi, mid, lo] = BANNER_FILL[tone];
  const gid = `ew-banner-${tone}`;
  return (
    <Tag className={`ew-banner text-lg sm:text-xl [@media(max-height:450px)]:text-base ${className}`}>
      <svg viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={hi} />
            <stop offset=".55" stopColor={mid} />
            <stop offset="1" stopColor={lo} />
          </linearGradient>
        </defs>
        {/* Tails, folded behind the band */}
        <path d="M0 14H34V46H0L10 30Z" fill={lo} stroke="#c9962f" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <path d="M300 14H266V46H300L290 30Z" fill={lo} stroke="#c9962f" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <path d="M24 46L34 40V46Z M276 46L266 40V46Z" fill="#1a0404" />
        {/* Main band */}
        <path d="M22 4H278V40H22Z" fill={`url(#${gid})`} stroke="#e0b24a" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <path d="M22 8H278 M22 36H278" stroke="#f8dc8c" strokeWidth=".8" opacity=".55" vectorEffect="non-scaling-stroke" />
      </svg>
      <span>{children}</span>
    </Tag>
  );
}

/** Thin gold rule with a centre gem, optionally with a label. */
export function OrnateDivider({label}: {label?: string}) {
  return (
    <div className="ew-divider text-[10px] uppercase tracking-[.2em] font-semibold" aria-hidden={label ? undefined : true}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M6 0L12 6L6 12L0 6Z" fill="currentColor" />
      </svg>
      {label && <span className="text-amber-200/85">{label}</span>}
      {label && (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M6 0L12 6L6 12L0 6Z" fill="currentColor" />
        </svg>
      )}
    </div>
  );
}

/** Round metal-framed icon holder. */
export function Medallion({
  children,
  color = '#f5c542',
  size = 40,
  className = '',
}: {
  children: React.ReactNode;
  color?: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`ew-medal ${className}`}
      style={{width: size, height: size, ['--m' as string]: color} as React.CSSProperties}
      aria-hidden="true">
      {children}
    </span>
  );
}

export type ButtonVariant = 'gold' | 'stone' | 'emerald' | 'danger' | 'arcane' | 'on';

/** Beveled metal-rimmed button. Accepts all native button props. */
export function FantasyButton({
  variant = 'stone',
  size = 'md',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}) {
  const v = variant === 'stone' ? '' : ` ew-btn--${variant}`;
  const s = size === 'md' ? '' : ` ew-btn--${size}`;
  return (
    <button type="button" className={`ew-btn${v}${s} ${className}`} {...rest}>
      {children}
    </button>
  );
}

/** The crossed-swords-on-shield crest used on the title and loading screens. */
export function ArenaCrest({size = 72}: {size?: number}) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.6))'}}>
      <defs>
        <linearGradient id="ew-crest-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b91c1c" />
          <stop offset="1" stopColor="#450a0a" />
        </linearGradient>
        <linearGradient id="ew-crest-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset=".5" stopColor="#f5c542" />
          <stop offset="1" stopColor="#a16207" />
        </linearGradient>
        <linearGradient id="ew-crest-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e5e7eb" />
          <stop offset=".5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#9ca3af" />
        </linearGradient>
      </defs>
      {/* Swords behind the shield */}
      <g transform="rotate(-38 50 50)">
        <rect x="47" y="4" width="6" height="66" rx="1" fill="url(#ew-crest-steel)" stroke="#374151" strokeWidth="1" />
        <rect x="38" y="68" width="24" height="5" rx="2" fill="url(#ew-crest-gold)" stroke="#3b2208" />
        <rect x="47.5" y="73" width="5" height="14" fill="#5b3a1a" />
        <circle cx="50" cy="90" r="4" fill="url(#ew-crest-gold)" stroke="#3b2208" />
      </g>
      <g transform="rotate(38 50 50)">
        <rect x="47" y="4" width="6" height="66" rx="1" fill="url(#ew-crest-steel)" stroke="#374151" strokeWidth="1" />
        <rect x="38" y="68" width="24" height="5" rx="2" fill="url(#ew-crest-gold)" stroke="#3b2208" />
        <rect x="47.5" y="73" width="5" height="14" fill="#5b3a1a" />
        <circle cx="50" cy="90" r="4" fill="url(#ew-crest-gold)" stroke="#3b2208" />
      </g>
      {/* Shield */}
      <path d="M50 22L74 30V50C74 66 63 76 50 82C37 76 26 66 26 50V30Z" fill="url(#ew-crest-gold)" stroke="#3b2208" strokeWidth="1.5" />
      <path d="M50 28L68 34V50C68 62 60 70 50 75C40 70 32 62 32 50V34Z" fill="url(#ew-crest-shield)" />
      <path d="M50 36L54 47H65L56 54L59 65L50 58L41 65L44 54L35 47H46Z" fill="url(#ew-crest-gold)" stroke="#3b2208" strokeWidth=".8" />
    </svg>
  );
}

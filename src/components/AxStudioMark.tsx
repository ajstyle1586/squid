import React, { useId } from 'react';

interface AxStudioMarkProps {
  size?: 'hero' | 'mini';
  className?: string;
}

/**
 * Custom inline SVG + CSS brushed-silver monochrome emblem for AX STUDIO.
 * STRICTLY NEUTRAL PALETTE ONLY (#050505, #0A0A0A, #141414, #262626, #525252, #737373, #A3A3A3, #C8C8C8, #E5E5E5, #FFFFFF).
 * Zero colored pigments, zero colored glows.
 */
export const AxStudioMark: React.FC<AxStudioMarkProps> = ({ size = 'hero', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const metalGradId = `ax-metal-${uid}`;
  const metalVerticalId = `ax-metal-v-${uid}`;
  const frameGradId = `ax-frame-${uid}`;
  const bevelGradId = `ax-bevel-${uid}`;
  const sheenClipId = `ax-sheen-clip-${uid}`;
  const sheenGradId = `ax-sheen-grad-${uid}`;
  const filterShadowId = `ax-shadow-${uid}`;

  if (size === 'mini') {
    return (
      <span className={`inline-flex items-center gap-2 select-none ${className}`}>
        <svg
          width="22"
          height="22"
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          <defs>
            <linearGradient id={frameGradId} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#A3A3A3" />
              <stop offset="68%" stopColor="#525252" />
              <stop offset="100%" stopColor="#E5E5E5" />
            </linearGradient>
            <linearGradient id={metalGradId} x1="16" y1="22" x2="104" y2="98" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="40%" stopColor="#C8C8C8" />
              <stop offset="72%" stopColor="#737373" />
              <stop offset="100%" stopColor="#E5E5E5" />
            </linearGradient>
          </defs>
          {/* Cut-corner beveled octagon frame */}
          <polygon
            points="32,8 88,8 112,32 112,88 88,112 32,112 8,88 8,32"
            fill="#0A0A0A"
            stroke={`url(#${frameGradId})`}
            strokeWidth="4"
          />
          {/* Interlocking angular AX monogram */}
          <path
            d="M22 86 L46 32 L57 32 L69 60 L60 66 L51.5 45 L33 86 Z"
            fill={`url(#${metalGradId})`}
          />
          <rect x="34" y="64" width="23" height="6" fill="#E5E5E5" />
          <path
            d="M54 32 L67 32 L79 52 L91 32 L102 32 L84.5 60 L102 86 L90 86 L78.5 67 L66.5 86 L55 86 L73 59 Z"
            fill={`url(#${metalGradId})`}
          />
        </svg>
      </span>
    );
  }

  return (
    <div
      className={`ax-hero-root relative flex flex-col items-center justify-center select-none ${className}`}
      role="img"
      aria-label="AX STUDIO"
    >
      {/* Ultra-subtle breathing monochrome white/silver rim vignette behind emblem */}
      <div
        className="ax-rim-vignette pointer-events-none absolute -top-10 h-60 w-60 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.12) 0%, rgba(163,163,163,0.05) 45%, rgba(10,10,10,0) 72%)',
        }}
        aria-hidden="true"
      />

      {/* Hero Emblem SVG */}
      <svg
        viewBox="0 0 220 200"
        className="ax-emblem-svg relative h-40 w-44 sm:h-44 sm:w-48 overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Multi-stop brushed silver/chrome gradient */}
          <linearGradient id={metalGradId} x1="20" y1="22" x2="200" y2="178" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="28%" stopColor="#CFCFCF" />
            <stop offset="56%" stopColor="#7A7A7A" />
            <stop offset="82%" stopColor="#E8E8E8" />
            <stop offset="100%" stopColor="#A3A3A3" />
          </linearGradient>

          <linearGradient id={metalVerticalId} x1="110" y1="28" x2="110" y2="162" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="42%" stopColor="#D4D4D4" />
            <stop offset="72%" stopColor="#737373" />
            <stop offset="100%" stopColor="#E5E5E5" />
          </linearGradient>

          <linearGradient id={frameGradId} x1="26" y1="12" x2="194" y2="188" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="24%" stopColor="#A3A3A3" />
            <stop offset="52%" stopColor="#525252" />
            <stop offset="78%" stopColor="#C8C8C8" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>

          <linearGradient id={bevelGradId} x1="110" y1="10" x2="110" y2="190" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#262626" />
            <stop offset="45%" stopColor="#141414" />
            <stop offset="100%" stopColor="#050505" />
          </linearGradient>

          {/* Animated diagonal metallic sheen */}
          <linearGradient id={sheenGradId} x1="0" y1="0" x2="1" y2="0.25">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="42%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="58%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <clipPath id={sheenClipId}>
            <polygon points="62,14 158,14 198,54 198,146 158,186 62,186 22,146 22,54" />
          </clipPath>

          <filter id={filterShadowId} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="4" stdDeviation="7" floodColor="#FFFFFF" floodOpacity="0.16" />
            <feDropShadow dx="0" dy="10" stdDeviation="14" floodColor="#050505" floodOpacity="0.85" />
          </filter>
        </defs>

        <g filter={`url(#${filterShadowId})`}>
          {/* Base beveled octagon fill */}
          <polygon
            points="62,14 158,14 198,54 198,146 158,186 62,186 22,146 22,54"
            fill={`url(#${bevelGradId})`}
          />

          {/* Subtle internal geometric bevel facets (monochrome architectural polish) */}
          <polygon points="62,14 110,14 110,30 68,30 38,60 22,54" fill="#262626" opacity="0.45" />
          <polygon points="198,146 158,186 110,186 110,170 152,170 182,140" fill="#050505" opacity="0.65" />

          {/* Outer hairline metallic silver border with draw animation */}
          <polygon
            className="ax-stroke-draw"
            points="62,14 158,14 198,54 198,146 158,186 62,186 22,146 22,54"
            fill="none"
            stroke={`url(#${frameGradId})`}
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />

          {/* Inner cut-corner hairline precision frame */}
          <polygon
            className="ax-stroke-draw-inner"
            points="68,26 152,26 186,60 186,140 152,174 68,174 34,140 34,60"
            fill="none"
            stroke="#525252"
            strokeWidth="1"
            opacity="0.75"
          />

          {/* Corner architectural ticks */}
          <g stroke="#C8C8C8" strokeWidth="1.2" opacity="0.75">
            <line x1="110" y1="6" x2="110" y2="22" />
            <line x1="110" y1="178" x2="110" y2="194" />
            <line x1="14" y1="100" x2="30" y2="100" />
            <line x1="190" y1="100" x2="206" y2="100" />
          </g>

          {/* Precision interlocking angular "AX" monogram */}
          <g className="ax-monogram-body">
            {/* 'A' main angled pillar left + right bevel */}
            <polygon
              points="46,142 82,56 98,56 122,114 107,122 90,78 63,142"
              fill={`url(#${metalGradId})`}
            />
            {/* 'A' inner dark chamfer facet for chrome depth */}
            <polygon
              points="82,56 90,56 63,142 56,142"
              fill="#FFFFFF"
              opacity="0.28"
            />
            {/* 'A' precision floating crossbar */}
            <polygon
              points="66,112 103,112 98,122 61,122"
              fill={`url(#${metalVerticalId})`}
            />

            {/* 'X' interlocking sharp diagonal blade 1 (dark knockout seam first for clean weave) */}
            <polygon
              points="100,56 120,56 174,142 154,142"
              fill="#0A0A0A"
            />
            <polygon
              points="103,56 119,56 171,142 155,142"
              fill={`url(#${metalGradId})`}
            />
            {/* 'X' specular edge highlight */}
            <line x1="104" y1="56" x2="156" y2="142" stroke="#FFFFFF" strokeWidth="1" opacity="0.65" />

            {/* 'X' interlocking sharp diagonal blade 2 */}
            <polygon
              points="154,56 174,56 116,142 96,142"
              fill="#0A0A0A"
            />
            <polygon
              points="157,56 172,56 114,142 99,142"
              fill={`url(#${metalVerticalId})`}
            />
            {/* 'X' specular inner edge */}
            <line x1="171" y1="56" x2="114" y2="142" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.55" />
          </g>

          {/* Animated brushed-silver sheen sweep clipped strictly to emblem */}
          <g clipPath={`url(#${sheenClipId})`} className="pointer-events-none">
            <rect
              className="ax-sheen-bar"
              x="-160"
              y="-20"
              width="120"
              height="240"
              transform="skewX(-24)"
              fill={`url(#${sheenGradId})`}
            />
          </g>
        </g>
      </svg>

      {/* Delicate hairline silver divider rule */}
      <div className="ax-divider mt-4 h-px w-40 bg-gradient-to-r from-transparent via-[#C8C8C8] to-transparent opacity-80" />

      {/* Wordmark directly underneath with metallic brushed-silver vertical gradient */}
      <div
        className="ax-wordmark relative mt-3.5 text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.34em] pl-[0.34em]"
        style={{
          backgroundImage:
            'linear-gradient(180deg, #FFFFFF 0%, #E5E5E5 32%, #737373 68%, #C8C8C8 100%)',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          filter: 'drop-shadow(0 2px 10px rgba(255,255,255,0.14))',
        }}
      >
        AX STUDIO
        <span className="ax-wordmark-sheen pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>
    </div>
  );
};

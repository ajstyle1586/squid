import React from 'react';

interface CrackOverlayProps {
  crackMeter: number; // 0..100
  isRedLock: boolean;
}

/**
 * Lightweight animated SVG glass crack lines appearing when crackMeter is 35–100%.
 */
export const CrackOverlay: React.FC<CrackOverlayProps> = ({ crackMeter, isRedLock }) => {
  if (crackMeter < 35 && !isRedLock) return null;

  const intensity = Math.max(0, Math.min(1, (crackMeter - 30) / 70));
  if (intensity <= 0.02) return null;

  return (
    <svg
      viewBox="0 0 400 800"
      preserveAspectRatio="none"
      className="pointer-events-none fixed inset-0 z-20 h-full w-full transition-opacity duration-150"
      style={{ opacity: Math.min(0.95, 0.25 + intensity * 0.75) }}
      aria-hidden="true"
    >
      {/* Stage 1 cracks (35%+) */}
      <g stroke="#FFFFFF" strokeWidth={1.5 + intensity * 1.5} strokeOpacity={0.6 + intensity * 0.3} fill="none">
        <path d="M200 320 L155 245 L110 215 L62 160" />
        <path d="M155 245 L178 180 L165 110" />
        <path d="M200 320 L255 268 L312 248 L368 185" />
        <path d="M200 320 L145 388 L95 420 L38 495" />
      </g>

      {/* Stage 2 cracks (55%+) */}
      {crackMeter >= 55 && (
        <g stroke="#FFCDD2" strokeWidth={2 + intensity * 1.5} fill="none" className="animate-crack-flash">
          <path d="M200 320 L268 380 L305 445 L355 520" />
          <path d="M268 380 L232 455 L242 548" />
          <path d="M145 388 L175 462 L138 560" />
          <path d="M255 268 L285 182 L338 118" />
        </g>
      )}

      {/* Stage 3 heavy shatter web (78%+) */}
      {crackMeter >= 78 && (
        <g stroke="#FF1744" strokeWidth={3} strokeOpacity={0.95} fill="none">
          <path d="M62 160 L12 95 M110 215 L45 265 M312 248 L385 312 M305 445 L388 475" />
          <path d="M95 420 L18 390 M242 548 L215 690 M138 560 L82 675 M355 520 L390 660" />
          <circle cx="200" cy="320" r="18" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="200" cy="320" r="44" stroke="#FFCDD2" strokeWidth="1.2" strokeDasharray="8 6" />
        </g>
      )}
    </svg>
  );
};

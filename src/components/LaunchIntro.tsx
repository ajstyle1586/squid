import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { Language } from '../types/game';
import { AxStudioMark } from './AxStudioMark';
import { audioSynth } from '../engine/audioSynth';

interface LaunchIntroProps {
  language: Language;
  muted: boolean;
  onUnlockAudio: () => Promise<void>;
  onComplete: () => void;
}

const STAGE1_DURATION_MS = 3000;
const STAGE2_DURATION_MS = 3500;

const LOADING_MESSAGES: Array<{ upTo: number; en: string; gu: string }> = [
  { upTo: 30, en: 'Syncing night mode...', gu: 'નાઈટ મોડ લોડ થાય છે...' },
  { upTo: 65, en: 'Checking motion sensors...', gu: 'મોશન સેન્સર તપાસાઈ રહ્યા છે...' },
  { upTo: 90, en: 'Calibrating Red & Green lights...', gu: 'રેડ-ગ્રીન લાઈટ તૈયાર થાય છે...' },
  { upTo: 101, en: 'Ready to run!', gu: 'દોડવા માટે તૈયાર!' },
];

// Deterministic lightweight ember particle configs (pure CSS animation)
const EMBERS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${(i * 19 + 7) % 94}%`,
  size: i % 3 === 0 ? 4 : 3,
  delay: `${(i * 0.27) % 2.4}s`,
  duration: `${2.4 + (i % 4) * 0.55}s`,
  color: i % 2 === 0 ? '#FF1744' : '#00E676',
}));

/**
 * Seamless 2-stage cold-load launch sequence (~6.5s total):
 * Stage 1 (3.0s): STRICT monochrome AX STUDIO classic splash + existing /ax-studio-intro.mp3
 * Stage 2 (3.5s): RED LIGHT: NIGHT RUN animated neon loader + existing /red-light-logo.png
 */
export const LaunchIntro: React.FC<LaunchIntroProps> = ({
  language,
  muted,
  onUnlockAudio,
  onComplete,
}) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const [stage1Fading, setStage1Fading] = useState(false);
  const [stage2Progress, setStage2Progress] = useState(0);
  const [showSkip, setShowSkip] = useState(false);
  const [needsTapForSound, setNeedsTapForSound] = useState(false);
  const [exiting, setExiting] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const completedRef = useRef(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    try {
      audioRef.current?.pause();
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      onComplete();
    }, 260);
  };

  // Stage 1: Mount audio + 3.0s timer (never stalls even if mobile autoplay is blocked)
  useEffect(() => {
    let audio: HTMLAudioElement | null = null;
    if (!muted) {
      try {
        audio = new Audio('/ax-studio-intro.mp3');
        audio.preload = 'auto';
        audio.volume = 0.9;
        audioRef.current = audio;

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              audioUnlockedRef.current = true;
              setNeedsTapForSound(false);
            })
            .catch(() => {
              // Autoplay rejected (iOS Safari / Android Chrome) — keep visual splash running smoothly!
              setNeedsTapForSound(true);
            });
        }
      } catch {
        setNeedsTapForSound(true);
      }
    }

    const fadeTimer = window.setTimeout(() => {
      setStage1Fading(true);
    }, 2600);

    const nextStageTimer = window.setTimeout(() => {
      setStage(2);
    }, STAGE1_DURATION_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(nextStageTimer);
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      }
    };
  }, [muted]);

  // Tap handler during Stage 1 to unlock audio & immediately play intro voice/music
  const handleStage1Tap = () => {
    if (muted) return;
    void onUnlockAudio();
    audioUnlockedRef.current = true;
    setNeedsTapForSound(false);
    if (audioRef.current) {
      audioRef.current.play().catch(() => {});
    } else {
      try {
        const audio = new Audio('/ax-studio-intro.mp3');
        audio.volume = 0.9;
        audioRef.current = audio;
        audio.play().catch(() => {});
      } catch {
        // ignore
      }
    }
  };

  // Stage 2: 3.5s progress bar + Skip button after 1.0s + soft synth chime if audio unlocked
  useEffect(() => {
    if (stage !== 2) return;

    if (audioUnlockedRef.current && !muted) {
      audioSynth.playConfirmChime();
    }

    const start = performance.now();
    let rafId = 0;
    const skipTimer = window.setTimeout(() => setShowSkip(true), 1000);

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / STAGE2_DURATION_MS) * 100);
      setStage2Progress(pct);
      if (elapsed >= STAGE2_DURATION_MS) {
        if (audioUnlockedRef.current && !muted) {
          audioSynth.playCountdownTick(true);
        }
        finishIntro();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(skipTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, muted]);

  const currentMsg =
    LOADING_MESSAGES.find((m) => stage2Progress <= m.upTo) ??
    LOADING_MESSAGES[LOADING_MESSAGES.length - 1];

  const isGu = language === 'gu';

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* ===================== STAGE 1: AX STUDIO MONOCHROME ===================== */}
      {stage === 1 && (
        <div
          onClick={handleStage1Tap}
          className={`relative flex h-full w-full flex-col items-center justify-center bg-[#050505] transition-opacity duration-500 ${
            stage1Fading ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Centered soft #1F1F1F radial studio spotlight — strictly monochrome */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, #1F1F1F 0%, #0E0E0E 38%, #050505 74%)',
            }}
            aria-hidden="true"
          />

          {/* Faint monochrome film grain overlay */}
          <div className="ax-film-grain pointer-events-none absolute inset-0" aria-hidden="true" />

          {/* Hero custom inline SVG monochrome AX STUDIO mark */}
          <div className="relative z-10 flex flex-col items-center">
            <AxStudioMark size="hero" />
            <div className="ax-presents mt-5 text-[11px] font-semibold uppercase tracking-[0.52em] pl-[0.52em] text-[#7A7A7A]">
              PRESENTS
            </div>
          </div>

          {/* Minimal monochrome "Tap for Sound" pill if mobile autoplay blocked */}
          {needsTapForSound && !muted && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleStage1Tap();
              }}
              className="fixed bottom-10 left-1/2 z-20 -translate-x-1/2 flex items-center gap-2 rounded-full border border-[#525252] bg-[#141414]/90 px-4 py-2 text-xs font-semibold tracking-wider text-[#E5E5E5] backdrop-blur active:scale-95 safe-bottom"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#FFFFFF]" />
              <span>Tap for Sound</span>
            </button>
          )}
        </div>
      )}

      {/* ===================== STAGE 2: RED LIGHT: NIGHT RUN LOADER ===================== */}
      {stage === 2 && (
        <div className="rl-shutter-in relative flex h-full w-full flex-col items-center justify-center bg-black px-6 safe-top safe-bottom">
          {/* Dual neon rim aura background (Red left, Green right) */}
          <div
            className="rl-aura-left pointer-events-none absolute -left-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full blur-[95px]"
            style={{ backgroundColor: 'rgba(255, 23, 68, 0.34)' }}
            aria-hidden="true"
          />
          <div
            className="rl-aura-right pointer-events-none absolute -right-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full blur-[95px]"
            style={{ backgroundColor: 'rgba(0, 230, 118, 0.30)' }}
            aria-hidden="true"
          />

          {/* Subtle floating ember particles */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {EMBERS.map((e) => (
              <span
                key={e.id}
                className="rl-ember absolute bottom-0 rounded-full"
                style={{
                  left: e.left,
                  width: `${e.size}px`,
                  height: `${e.size}px`,
                  backgroundColor: e.color,
                  boxShadow: `0 0 10px ${e.color}`,
                  animationDelay: e.delay,
                  animationDuration: e.duration,
                }}
              />
            ))}
          </div>

          {/* Skip button appears after 1.0s */}
          {showSkip && (
            <button
              type="button"
              onClick={finishIntro}
              className="fixed right-4 top-4 z-30 rounded-full border border-zinc-700/80 bg-zinc-950/85 px-4 py-1.5 text-xs font-black tracking-wide text-zinc-200 backdrop-blur active:scale-95 safe-top"
              style={{ marginTop: 'max(0px, var(--sat))' }}
            >
              Skip ›
            </button>
          )}

          {/* Logo container with bounce scale, dual rim glow, scanner sweep, and glint flare */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="rl-logo-pop relative flex items-center justify-center rounded-3xl p-2">
              {/* Red-Green dual breathing halo */}
              <div
                className="rl-dual-halo pointer-events-none absolute inset-0 rounded-3xl"
                aria-hidden="true"
              />

              {/* Red-eye glint flare pulse */}
              <div
                className="rl-eye-glint pointer-events-none absolute left-1/2 top-[30%] h-3 w-3 -translate-x-1/2 rounded-full bg-white"
                aria-hidden="true"
              />

              <img
                src="/red-light-logo.png"
                alt="RED LIGHT: NIGHT RUN"
                className="relative z-10 h-56 w-56 sm:h-64 sm:w-64 object-contain rounded-2xl drop-shadow-[0_0_24px_rgba(0,0,0,0.9)]"
              />

              {/* Subtle vertical laser / CRT scanner sweep */}
              <div
                className="rl-scan-sweep pointer-events-none absolute inset-x-2 top-0 z-20 h-1 rounded-full bg-gradient-to-r from-neonRed via-white to-neonGreen opacity-75"
                aria-hidden="true"
              />
            </div>

            {/* Progress bar (0% -> 100%, Red -> Amber -> Green) */}
            <div className="mt-8 w-[min(80vw,310px)]">
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-zinc-900 border border-zinc-800">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${stage2Progress}%`,
                    background:
                      'linear-gradient(90deg, #FF1744 0%, #FFC400 52%, #00E676 100%)',
                    boxShadow: '0 0 14px rgba(0, 230, 118, 0.45)',
                  }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-zinc-200 truncate">
                  {isGu ? currentMsg.gu : currentMsg.en}
                </span>
                <span className="font-mono font-black text-neonGreen shrink-0">
                  {Math.round(stage2Progress)}%
                </span>
              </div>

              {/* Subtle secondary language hint */}
              <div className="mt-1 text-center text-[10px] font-medium text-zinc-500">
                {isGu ? currentMsg.en : currentMsg.gu}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

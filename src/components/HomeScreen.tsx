import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Play,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { Language } from '../types/game';
import { LANGUAGE_META, TRANSLATIONS } from '../engine/i18n';
import type { PermissionResult } from '../engine/sensorEngine';
import { AxStudioMark } from './AxStudioMark';

interface HomeScreenProps {
  nickname: string;
  onNicknameChange: (name: string) => void;
  joinCode: string;
  onJoinCodeChange: (code: string) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  unlocked: boolean;
  permissionStatus: PermissionResult | null;
  muted: boolean;
  onToggleMute: () => void;
  onUnlock: () => Promise<void>;
  onSoloRun: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onOpenBeacon: () => void;
  onOpenInstructions: () => void;
  onReplayIntro: () => void;
  canInstallPwa: boolean;
  isIosSafari: boolean;
  onInstallPwa: () => void;
  hasSupabase: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  nickname,
  onNicknameChange,
  joinCode,
  onJoinCodeChange,
  language,
  onLanguageChange,
  unlocked,
  permissionStatus,
  muted,
  onToggleMute,
  onUnlock,
  onSoloRun,
  onCreateRoom,
  onJoinRoom,
  onOpenBeacon,
  onOpenInstructions,
  onReplayIntro,
  canInstallPwa,
  isIosSafari,
  onInstallPwa,
  hasSupabase,
}) => {
  const [unlocking, setUnlocking] = useState(false);
  const t = TRANSLATIONS[language];
  const isInsecure = typeof window !== 'undefined' && !window.isSecureContext;

  const handleUnlockClick = async () => {
    setUnlocking(true);
    try {
      await onUnlock();
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white flex flex-col justify-between safe-top safe-bottom safe-x pb-6 pt-12">
      <div className="mx-auto w-full max-w-md flex-1 flex flex-col gap-5">
        {/* HTTPS Warning Banner */}
        {isInsecure && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-neonAmber/50 bg-neonAmber/10 px-3.5 py-2.5 text-xs text-neonAmber">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Motion sensors and camera require HTTPS on mobile browsers. Desktop Test Mode works
              anytime.
            </span>
          </div>
        )}

        {/* Hero Logo PNG + Title */}
        <div className="text-center pt-1 flex flex-col items-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-zinc-300">
            <span className="h-2.5 w-2.5 rounded-full bg-neonRed animate-pulse" />
            <span>~18m × 9m Night Court</span>
            <span className="h-2.5 w-2.5 rounded-full bg-neonGreen animate-pulse" />
          </div>

          <img
            src="/red-light-logo.png"
            alt="RED LIGHT: NIGHT RUN"
            className="mt-3 h-28 w-28 sm:h-32 sm:w-32 rounded-2xl object-contain shadow-[0_0_26px_rgba(255,23,68,0.28)]"
          />

          <h1 className="mt-2.5 text-4xl sm:text-5xl font-black tracking-tighter leading-[0.95]">
            <span className="text-neonRed drop-shadow-[0_0_24px_rgba(255,23,68,0.5)]">
              RED LIGHT
            </span>
            <br />
            <span className="text-white">NIGHT RUN</span>
          </h1>

          <p className="mt-2 text-sm font-medium text-zinc-400">
            1 to 15+ players · Every phone is a motion beacon
          </p>
        </div>

        {/* Language & Audio Quick Strip */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex rounded-xl bg-zinc-900 p-1 border border-zinc-800">
            {(['en', 'hinglish', 'gu'] as Language[]).map((lang) => (
              <button
                key={lang}
                onClick={() => onLanguageChange(lang)}
                className={`rounded-lg px-3 py-1.5 text-xs font-black transition ${
                  language === lang
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {LANGUAGE_META[lang].label}
              </button>
            ))}
          </div>

          <button
            onClick={onToggleMute}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs font-bold text-zinc-200 active:scale-95"
          >
            {muted ? (
              <>
                <VolumeX className="h-4 w-4 text-neonRed" /> Muted
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-neonGreen" /> Sound On
              </>
            )}
          </button>
        </div>

        {/* Mandatory Permission & Sound Unlock Gate */}
        <div
          className={`rounded-3xl border-2 p-4 transition ${
            unlocked
              ? 'border-neonGreen/60 bg-neonGreen/10'
              : 'border-neonAmber/80 bg-zinc-950 shadow-[0_0_28px_rgba(255,196,0,0.18)]'
          }`}
        >
          {!unlocked ? (
            <button
              onClick={handleUnlockClick}
              disabled={unlocking}
              className="flex w-full items-center justify-center gap-3 rounded-2xl bg-neonAmber py-4 px-5 text-lg font-black text-black shadow-lg active:scale-[0.98] disabled:opacity-60"
            >
              <Smartphone className="h-6 w-6" />
              <span>{unlocking ? 'UNLOCKING…' : 'Enable Motion & Sound'}</span>
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-7 w-7 text-neonGreen shrink-0" />
                <div>
                  <div className="text-sm font-black text-neonGreen">READY FOR NIGHT RUN</div>
                  <div className="text-[11px] font-semibold text-zinc-300">
                    Motion:{' '}
                    {permissionStatus?.motion === 'granted'
                      ? 'Active'
                      : permissionStatus?.motion === 'denied'
                      ? 'Denied (Use Test Mode)'
                      : 'Desktop / Test Mode'}{' '}
                    · Audio Unlocked
                  </div>
                </div>
              </div>
              <button
                onClick={handleUnlockClick}
                className="rounded-xl bg-zinc-800 px-3 py-1.5 text-[11px] font-bold text-zinc-200 active:scale-95"
              >
                Chime
              </button>
            </div>
          )}

          {permissionStatus?.motion === 'denied' && (
            <p className="mt-2 text-xs text-neonAmber">
              Sensor access was blocked. You can still play with the corner Test Drawer buttons or
              enable Motion in Safari/Android site settings.
            </p>
          )}
        </div>

        {/* Nickname Input */}
        <div>
          <label className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-zinc-400">
            Your Runner Nickname
          </label>
          <input
            type="text"
            maxLength={14}
            value={nickname}
            onChange={(e) => onNicknameChange(e.target.value)}
            placeholder="e.g. Flash, Zara, Rocket…"
            className="w-full rounded-2xl border-2 border-zinc-800 bg-zinc-950 px-4 py-3.5 text-lg font-black text-white placeholder-zinc-600 outline-none focus:border-neonGreen"
          />
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 gap-3">
          <button
            onClick={onSoloRun}
            disabled={!unlocked}
            className="flex items-center justify-between rounded-2xl bg-neonGreen px-5 py-4 text-black shadow-[0_0_25px_rgba(0,230,118,0.28)] active:scale-[0.98] disabled:opacity-40"
          >
            <div className="flex items-center gap-3 text-left">
              <Play className="h-7 w-7 fill-black" />
              <div>
                <div className="text-xl font-black leading-tight">Solo Run</div>
                <div className="text-xs font-bold opacity-80">
                  Race 3 AI ghosts · Save Personal Best
                </div>
              </div>
            </div>
            <Zap className="h-5 w-5 opacity-75" />
          </button>

          <button
            onClick={onCreateRoom}
            disabled={!unlocked}
            className="flex items-center justify-between rounded-2xl border-2 border-zinc-700 bg-zinc-900 px-5 py-3.5 text-white active:scale-[0.98] disabled:opacity-40"
          >
            <div className="flex items-center gap-3 text-left">
              <Users className="h-6 w-6 text-neonCyan" />
              <div>
                <div className="text-lg font-black leading-tight">Create Room</div>
                <div className="text-xs font-semibold text-zinc-400">
                  {hasSupabase
                    ? 'Online Supabase Realtime Room'
                    : 'Local / Multi-Tab Demo Room + AI Bots'}
                </div>
              </div>
            </div>
          </button>

          {/* Join 4-digit Room Code */}
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={joinCode}
              onChange={(e) => onJoinCodeChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit Code"
              className="flex-1 rounded-2xl border-2 border-zinc-800 bg-zinc-950 px-4 py-3 text-center font-mono text-xl font-black tracking-[0.25em] text-white placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:text-zinc-600 outline-none focus:border-neonCyan"
            />
            <button
              onClick={onJoinRoom}
              disabled={!unlocked || joinCode.length !== 4}
              className="rounded-2xl bg-neonCyan px-6 py-3 text-base font-black text-black active:scale-95 disabled:opacity-35"
            >
              JOIN
            </button>
          </div>

          <button
            onClick={onOpenBeacon}
            disabled={!unlocked}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm font-black text-zinc-200 active:scale-[0.98] disabled:opacity-40"
          >
            <QrCode className="h-5 w-5 text-white" />
            <span>Open as Finish Line Beacon</span>
          </button>

          {/* Instructions / Rules & Install Pill Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenInstructions}
              className="flex items-center justify-center gap-2 rounded-2xl border border-neonCyan/50 bg-neonCyan/10 px-4 py-3 text-xs font-black text-neonCyan active:scale-[0.98]"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>Instructions / નિયમો</span>
            </button>

            <button
              onClick={onReplayIntro}
              className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs font-black text-zinc-300 active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Replay Intro</span>
            </button>
          </div>

          {/* PWA Install Pill (Android) or crisp iOS Safari hint */}
          {canInstallPwa && (
            <button
              onClick={onInstallPwa}
              className="flex items-center justify-center gap-2 rounded-2xl border border-neonGreen/60 bg-neonGreen/10 px-4 py-2.5 text-xs font-black text-neonGreen active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              <span>Install App</span>
            </button>
          )}
          {!canInstallPwa && isIosSafari && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-center text-[11px] font-semibold text-zinc-400">
              Install on iPhone: Share → <span className="text-white font-bold">Add to Home Screen</span>
            </div>
          )}
        </div>

        {/* Safety Reminder Footer */}
        <div className="flex items-start gap-2 rounded-2xl border border-zinc-900 bg-zinc-950/90 px-3.5 py-2.5 text-[11px] leading-snug text-zinc-400">
          <ShieldAlert className="h-4 w-4 text-neonAmber shrink-0 mt-0.5" />
          <span>{t.safetyBanner}</span>
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#0A0A0A] px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#A3A3A3]">
          <AxStudioMark size="mini" />
          <span>Built by AX STUDIO</span>
        </div>
        <div className="text-center text-[11px] font-mono text-zinc-600">
          {hasSupabase ? 'Realtime: Supabase Cloud' : 'Mode: Offline / Demo + BroadcastChannel'}
        </div>
      </div>
    </div>
  );
};

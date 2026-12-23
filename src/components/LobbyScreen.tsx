import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Camera,
  Copy,
  Check,
  Footprints,
  Gavel,
  Play,
  QrCode,
  Radio,
  Sparkles,
  Users,
  Volume2,
  Wifi,
} from 'lucide-react';
import type {
  BotPace,
  Difficulty,
  FinishMode,
  GameMode,
  Language,
  MatchState,
  PenaltyMode,
  PlayerRole,
  RoomSettings,
} from '../types/game';
import { DIFFICULTY_PRESETS } from '../types/game';
import { LANGUAGE_META } from '../engine/i18n';
import type { SensorEngine } from '../engine/sensorEngine';
import { AxStudioMark } from './AxStudioMark';

interface LobbyScreenProps {
  match: MatchState;
  selfId: string;
  isHost: boolean;
  syncOffsetMs: number;
  rttMs: number;
  sensorEngine: SensorEngine;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onSetRole: (role: PlayerRole) => void;
  onAddBot: () => void;
  onRemoveBots: () => void;
  onStartRace: () => void;
  onOpenBeacon: () => void;
  onOpenJudge: () => void;
  onOpenInstructions: () => void;
  onBackHome: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  match,
  selfId,
  isHost,
  syncOffsetMs,
  rttMs,
  sensorEngine,
  onUpdateSettings,
  onSetRole,
  onAddBot,
  onRemoveBots,
  onStartRace,
  onOpenBeacon,
  onOpenJudge,
  onOpenInstructions,
  onBackHome,
}) => {
  const [inviteQrUrl, setInviteQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [walkCalibrating, setWalkCalibrating] = useState(false);
  const [walkSteps, setWalkSteps] = useState(0);
  const [showQrModal, setShowQrModal] = useState(false);

  const settings = match.settings;
  const players = Object.values(match.players);
  const hasBots = players.some((p) => p.isBot);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${match.roomCode}`
      : `?room=${match.roomCode}`;

  useEffect(() => {
    QRCode.toDataURL(inviteUrl, { width: 280, margin: 2, color: { dark: '#000000', light: '#FFFFFF' } })
      .then((url) => setInviteQrUrl(url))
      .catch(() => setInviteQrUrl(''));
  }, [inviteUrl]);

  // Track walk-calibration step counter
  useEffect(() => {
    if (!walkCalibrating) return;
    sensorEngine.getStepDetector().reset();
    sensorEngine.updateGameState({
      phase: 'GREEN',
      difficulty: settings.difficulty,
      safeFinishFreeze: false,
      poseCommand: null,
      poseCheckActive: false,
      penaltyLocked: false,
    });
    const timer = window.setInterval(() => {
      setWalkSteps(sensorEngine.getSteps());
    }, 150);
    return () => {
      window.clearInterval(timer);
      sensorEngine.updateGameState({
        phase: 'IDLE',
        difficulty: settings.difficulty,
        safeFinishFreeze: false,
        poseCommand: null,
        poseCheckActive: false,
        penaltyLocked: false,
      });
    };
  }, [walkCalibrating, sensorEngine, settings.difficulty]);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleFinishWalkCal = () => {
    setWalkCalibrating(false);
    const measured = Math.max(8, Math.min(40, walkSteps || 20));
    onUpdateSettings({ targetSteps: measured });
  };

  const syncBadgeLabel = isHost
    ? 'HOST · ±0ms'
    : `Synced ±${Math.max(4, Math.abs(Math.round(rttMs / 2 || syncOffsetMs)))}ms`;

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white safe-top safe-bottom safe-x pb-28 pt-12">
      <div className="mx-auto w-full max-w-lg flex flex-col gap-4">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 pr-14">
          <button
            onClick={onBackHome}
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-900 border border-zinc-800 text-white active:scale-95 shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/red-light-logo.png"
              alt="RED LIGHT: NIGHT RUN"
              className="h-9 w-9 rounded-lg object-contain shrink-0"
            />
            <div className="text-center">
              <div className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                Room Code
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-black tracking-[0.2em] text-neonGreen leading-none">
                {match.roomCode}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onOpenInstructions}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neonCyan/10 border border-neonCyan/50 text-neonCyan active:scale-95"
              aria-label="Instructions"
              title="Instructions / નિયમો"
            >
              <BookOpen className="h-5 w-5" />
            </button>
            <button
              onClick={() => setShowQrModal((v) => !v)}
              className="flex h-11 items-center gap-1 rounded-2xl bg-zinc-900 border border-zinc-800 px-2.5 text-xs font-black text-white active:scale-95"
            >
              <QrCode className="h-4 w-4 text-neonCyan" />
              <span className="hidden sm:inline">Invite</span>
            </button>
          </div>
        </div>

        {/* Sync & Transport Badge Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-neonGreen">
            <Wifi className="h-4 w-4" />
            <span>{syncBadgeLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-300">
              {match.transportMode === 'supabase' ? 'Supabase Live' : 'Local / Demo'}
            </span>
            <button
              onClick={handleCopyInvite}
              className="flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-neonGreen" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Link'}
            </button>
          </div>
        </div>

        {/* Shareable Invite QR Card */}
        {showQrModal && inviteQrUrl && (
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-white p-4 text-black">
            <img src={inviteQrUrl} alt="Join Room QR" className="h-48 w-48 rounded-xl" />
            <div className="font-mono text-sm font-black">Scan to join Room {match.roomCode}</div>
            <div className="text-[11px] text-zinc-600 break-all text-center">{inviteUrl}</div>
          </div>
        )}

        {/* Quick Spare-Phone Role Links */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onOpenBeacon}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 py-2.5 px-3 text-xs font-black text-zinc-200 active:scale-95"
          >
            <Radio className="h-4 w-4 text-white" /> Line Beacon QR
          </button>
          <button
            onClick={onOpenJudge}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 py-2.5 px-3 text-xs font-black text-zinc-200 active:scale-95"
          >
            <Gavel className="h-4 w-4 text-neonAmber" /> Judge / Spotter
          </button>
        </div>

        {/* Roster */}
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-neonCyan" />
              <span className="text-sm font-black uppercase tracking-wide">
                Players ({players.length})
              </span>
            </div>
            {isHost && (
              <div className="flex gap-1.5">
                <button
                  onClick={onAddBot}
                  className="flex items-center gap-1 rounded-xl bg-zinc-800 px-2.5 py-1 text-[11px] font-bold text-neonGreen active:scale-95"
                >
                  <Bot className="h-3.5 w-3.5" /> + Bot
                </button>
                {hasBots && (
                  <button
                    onClick={onRemoveBots}
                    className="rounded-xl bg-zinc-800 px-2.5 py-1 text-[11px] font-bold text-zinc-400 active:scale-95"
                  >
                    Clear Bots
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {players.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 ${
                  p.id === selfId
                    ? 'border-neonGreen/60 bg-neonGreen/10'
                    : 'border-zinc-800 bg-zinc-900'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="truncate text-sm font-black">{p.nickname}</span>
                  {p.isHost && (
                    <span className="rounded bg-neonAmber/20 px-1.5 py-0.5 text-[9px] font-black text-neonAmber">
                      HOST
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10px] text-zinc-400 shrink-0 ml-2">
                  {p.isBot
                    ? p.botPace?.toUpperCase()
                    : p.role !== 'RUNNER'
                    ? p.role
                    : `±${Math.max(0, p.rttMs)}ms`}
                </span>
              </div>
            ))}
          </div>

          {/* Own Role Switch */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <span className="text-[11px] font-bold text-zinc-400">Your Role</span>
            <div className="flex gap-1.5">
              {(['RUNNER', 'JUDGE', 'BEACON'] as PlayerRole[]).map((role) => (
                <button
                  key={role}
                  onClick={() => onSetRole(role)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-black ${
                    match.players[selfId]?.role === role
                      ? 'bg-white text-black'
                      : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Game Mode & Language */}
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
                Match Mode
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  ['solo', 'Solo'],
                  ['duel', '1v1'],
                  ['squad', 'Squad'],
                ] as Array<[GameMode, string]>).map(([mode, label]) => (
                  <button
                    key={mode}
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ gameMode: mode })}
                    className={`rounded-xl py-2 text-xs font-black transition ${
                      settings.gameMode === mode
                        ? 'bg-neonCyan text-black'
                        : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
                Voice &amp; UI Language
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['en', 'hinglish', 'gu'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => onUpdateSettings({ language: lang })}
                    className={`rounded-xl py-2 text-xs font-black transition ${
                      settings.language === lang
                        ? 'bg-white text-black'
                        : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {LANGUAGE_META[lang].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bot Pace (when solo or bots present) */}
          {hasBots && (
            <div>
              <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
                AI Ghost Pace
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['slow', 'pro', 'demon'] as BotPace[]).map((pace) => (
                  <button
                    key={pace}
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ botPace: pace })}
                    className={`rounded-xl py-2 text-xs font-black uppercase ${
                      settings.botPace === pace
                        ? 'bg-neonAmber text-black'
                        : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {pace}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Difficulty (Grace Buffer) */}
          <div>
            <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Difficulty &amp; Braking Grace Buffer
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['easy', 'normal', 'chaos'] as Difficulty[]).map((diff) => (
                <button
                  key={diff}
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ difficulty: diff })}
                  className={`rounded-xl py-2.5 px-2 text-center transition ${
                    settings.difficulty === diff
                      ? diff === 'easy'
                        ? 'bg-neonGreen text-black'
                        : diff === 'normal'
                        ? 'bg-neonAmber text-black'
                        : 'bg-neonRed text-white'
                      : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                  }`}
                >
                  <div className="text-xs font-black uppercase">{diff}</div>
                  <div className="text-[10px] font-mono opacity-80">
                    {DIFFICULTY_PRESETS[diff].graceMs}ms
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Penalty Mode */}
          <div>
            <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Penalty Mode
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['pushback', 'Push-Back 5s'],
                ['three_strike', '3-Strike Out'],
                ['instant', 'Instant Out'],
              ] as Array<[PenaltyMode, string]>).map(([mode, label]) => (
                <button
                  key={mode}
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ penaltyMode: mode })}
                  className={`rounded-xl py-2.5 px-1.5 text-[11px] font-black leading-tight ${
                    settings.penaltyMode === mode
                      ? 'bg-neonRed text-white'
                      : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Hybrid Finish-Line Mode */}
          <div>
            <div className="mb-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
              Finish-Line Mode (~18m Court)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['steps', 'Step Hold'],
                ['qr', 'Pro QR'],
                ['judge', 'Judge Tap'],
              ] as Array<[FinishMode, string]>).map(([mode, label]) => (
                <button
                  key={mode}
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ finishMode: mode })}
                  className={`rounded-xl py-2.5 text-xs font-black ${
                    settings.finishMode === mode
                      ? 'bg-neonCyan text-black'
                      : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Step Calibration Wizard for Mode A */}
            {settings.finishMode === 'steps' && (
              <div className="mt-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-black text-white">
                    <Footprints className="h-4 w-4 text-neonGreen" />
                    Target Steps: <span className="text-neonGreen">{settings.targetSteps}</span>
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    Unlock ≥{Math.floor(settings.targetSteps * 0.75)} steps · ≥
                    {settings.minGreenTimeSec.toFixed(1)}s
                  </span>
                </div>

                <input
                  type="range"
                  min={8}
                  max={40}
                  step={1}
                  disabled={!isHost}
                  value={settings.targetSteps}
                  onChange={(e) => onUpdateSettings({ targetSteps: Number(e.target.value) })}
                  className="night-slider w-full"
                />

                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-zinc-400">
                    Min Green Time: {settings.minGreenTimeSec.toFixed(1)}s
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={10}
                    step={0.5}
                    disabled={!isHost}
                    value={settings.minGreenTimeSec}
                    onChange={(e) => onUpdateSettings({ minGreenTimeSec: Number(e.target.value) })}
                    className="night-slider w-36"
                  />
                </div>

                {isHost && (
                  <div className="flex gap-2">
                    {!walkCalibrating ? (
                      <button
                        onClick={() => setWalkCalibrating(true)}
                        className="flex-1 rounded-xl bg-zinc-800 py-2 text-xs font-black text-neonGreen active:scale-95"
                      >
                        Start Track Walk Calibration
                      </button>
                    ) : (
                      <button
                        onClick={handleFinishWalkCal}
                        className="flex-1 rounded-xl bg-neonGreen py-2 text-xs font-black text-black animate-pulse"
                      >
                        Reached Finish ({walkSteps} steps) — SAVE
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fun Twist Toggles */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-zinc-400">
              <Sparkles className="h-3.5 w-3.5 text-neonAmber" /> Fun Twists
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([
                {
                  key: 'fakeOutEnabled',
                  label: 'Tape-Stop Fake-Out',
                  sub: '~30% panic audio, 0 penalty',
                  icon: Volume2,
                },
                {
                  key: 'ghostHornEnabled',
                  label: 'Ghost Horn Sabotage',
                  sub: '2 audio pranks per ghost',
                  icon: Volume2,
                },
                {
                  key: 'poseCommandsEnabled',
                  label: 'Crazy Red Pose',
                  sub: 'Every 3rd red: tilt/overhead',
                  icon: Sparkles,
                },
                {
                  key: 'victorySnapEnabled',
                  label: 'Victory Snap Proof',
                  sub: 'Low-res auto photo on finish',
                  icon: Camera,
                },
              ] as const).map(({ key, label, sub, icon: Icon }) => {
                const enabled = settings[key];
                return (
                  <button
                    key={key}
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ [key]: !enabled })}
                    className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 text-left transition ${
                      enabled
                        ? 'border-neonGreen/60 bg-neonGreen/10 text-white'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          enabled ? 'text-neonGreen' : 'text-zinc-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate">{label}</div>
                        <div className="text-[10px] text-zinc-400 truncate">{sub}</div>
                      </div>
                    </div>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-black shrink-0 ${
                        enabled ? 'bg-neonGreen text-black' : 'bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer AX STUDIO Monochrome Pill */}
        <div className="flex justify-center pt-1 pb-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#0A0A0A] px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-[#A3A3A3]">
            <AxStudioMark size="mini" />
            <span>Built by AX STUDIO</span>
          </div>
        </div>
      </div>

      {/* Fixed Bottom START RACE Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-black/95 px-4 py-3 backdrop-blur safe-bottom">
        <div className="mx-auto max-w-lg">
          {isHost ? (
            <button
              onClick={onStartRace}
              className="flex w-full items-center justify-center gap-3 rounded-2xl bg-neonGreen py-4 text-xl font-black text-black shadow-[0_0_28px_rgba(0,230,118,0.4)] active:scale-[0.98]"
            >
              <Play className="h-6 w-6 fill-black" />
              <span>START RACE</span>
            </button>
          ) : (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 py-3.5 text-center text-sm font-black text-zinc-300">
              Waiting for Host to start the race…
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

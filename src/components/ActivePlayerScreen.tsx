import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  Footprints,
  Lock,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Timer,
  Trophy,
  Volume2,
} from 'lucide-react';
import type {
  MatchState,
  PlayerState,
  PoseCommand,
  RoundPhase,
  SensorTelemetry,
  StepTelemetry,
} from '../types/game';
import { HOLD_TO_FINISH_MS } from '../types/game';
import { TRANSLATIONS } from '../engine/i18n';
import { formatRaceTime } from '../engine/mediaUtils';
import { CrackOverlay } from './CrackOverlay';

interface ActivePlayerScreenProps {
  match: MatchState;
  selfPlayer: PlayerState;
  phase: RoundPhase;
  phaseRemainingMs: number;
  phaseProgress: number; // 0..1
  inFakeOut: boolean;
  inFirstHalfOfGrace: boolean;
  poseCommand: PoseCommand | null;
  poseCheckActive: boolean;
  countdownDigit: string;
  telemetry: SensorTelemetry;
  stepTelemetry: StepTelemetry;
  sabotageToast: { fromName: string; soundLabel: string } | null;
  penaltyRemainingMs: number;
  onSafeFreezeChange: (active: boolean) => void;
  onTriggerFinish: () => void;
  onOpenQrScanner: () => void;
  onGoSpectator: () => void;
  onLeaveToLobby: () => void;
}

export const ActivePlayerScreen: React.FC<ActivePlayerScreenProps> = ({
  match,
  selfPlayer,
  phase,
  phaseRemainingMs,
  phaseProgress,
  inFakeOut,
  inFirstHalfOfGrace,
  poseCommand,
  poseCheckActive,
  countdownDigit,
  telemetry,
  stepTelemetry,
  sabotageToast,
  penaltyRemainingMs,
  onSafeFreezeChange,
  onTriggerFinish,
  onOpenQrScanner,
  onGoSpectator,
  onLeaveToLobby,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);

  const settings = match.settings;
  const t = TRANSLATIONS[settings.language];
  const requiredSteps = Math.floor(settings.targetSteps * 0.75);
  const requiredGreenMs = settings.minGreenTimeSec * 1000;
  const stepsReady = selfPlayer.steps >= requiredSteps;
  const timeReady = selfPlayer.greenElapsedMs >= requiredGreenMs;
  const isFinished = selfPlayer.status === 'FINISHED';
  const isPenalized = penaltyRemainingMs > 0;
  const isEliminated = selfPlayer.status === 'ELIMINATED';

  // Can press Finish button: Mode A requires both gates; Mode B QR requires not RED_LOCK
  const finishLockedByPhase = phase === 'RED_LOCK' || phase === 'SETTLE' || phase === 'COUNTDOWN' || phase === 'IDLE';
  const canHoldFinish =
    settings.finishMode === 'steps' &&
    stepsReady &&
    timeReady &&
    !finishLockedByPhase &&
    !isPenalized &&
    !isFinished &&
    !isEliminated;

  const canScanQr =
    settings.finishMode === 'qr' &&
    !finishLockedByPhase &&
    !isPenalized &&
    !isFinished &&
    !isEliminated;

  // Safe Finish Freeze when holding during GREEN or first 50% of GRACE
  const safeWindowOpen = phase === 'GREEN' || (phase === 'GRACE' && inFirstHalfOfGrace);

  useEffect(() => {
    onSafeFreezeChange(isHolding && safeWindowOpen);
  }, [isHolding, safeWindowOpen, onSafeFreezeChange]);

  const stopHold = () => {
    setIsHolding(false);
    setHoldProgress(0);
    holdStartRef.current = null;
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
  };

  const startHold = () => {
    if (!canHoldFinish) return;
    setIsHolding(true);
    holdStartRef.current = performance.now();

    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const prog = Math.min(1, elapsed / HOLD_TO_FINISH_MS);
      setHoldProgress(prog);
      if (prog >= 1) {
        stopHold();
        onTriggerFinish();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  // Cancel hold if RED_LOCK hits and not in safe window
  useEffect(() => {
    if (isHolding && (phase === 'RED_LOCK' || phase === 'SETTLE')) {
      stopHold();
    }
  }, [isHolding, phase]);

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) {
        cancelAnimationFrame(holdRafRef.current);
      }
      onSafeFreezeChange(false);
    };
  }, [onSafeFreezeChange]);

  // Compute rank among finished players
  const finishedPlayers = Object.values(match.players)
    .filter((p) => p.status === 'FINISHED' && p.finishTimeMs !== null)
    .sort((a, b) => (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0));
  const selfRank = finishedPlayers.findIndex((p) => p.id === selfPlayer.id) + 1;

  // Dynamic beacon styling
  let borderClass = 'border-zinc-800';
  let bgClass = 'bg-black';
  let accentColor = '#00E676';
  let bigLabel = t.run;

  if (isFinished) {
    borderClass = 'neon-border-cyan';
    bgClass = 'bg-[#001820]';
    accentColor = '#00E5FF';
    bigLabel = t.finished;
  } else if (phase === 'GREEN') {
    if (inFakeOut) {
      borderClass = 'neon-border-amber';
      bgClass = 'bg-[#1a1500]';
      accentColor = '#FFC400';
      bigLabel = t.fakeOutFlash;
    } else {
      borderClass = 'neon-border-green animate-beacon-breathe';
      bgClass = 'bg-[#00170a]';
      accentColor = '#00E676';
      bigLabel = t.run;
    }
  } else if (phase === 'GRACE') {
    borderClass = 'neon-border-amber';
    bgClass = 'bg-[#1f1600]';
    accentColor = '#FFC400';
    bigLabel = t.freezeNow;
  } else if (phase === 'SETTLE') {
    borderClass = 'neon-border-amber';
    bgClass = 'bg-[#210c00]';
    accentColor = '#FF9100';
    bigLabel = 'SETTLE…';
  } else if (phase === 'RED_LOCK') {
    borderClass = 'neon-border-red';
    bgClass = 'bg-[#1f0007]';
    accentColor = '#FF1744';
    bigLabel = t.statue;
  }

  const crackPct = Math.round(telemetry.crackMeter);
  const ringRadius = 74;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - crackPct / 100);

  // Live race progress summary for other runners
  const runners = Object.values(match.players).filter((p) => p.role === 'RUNNER');
  const finishedCount = runners.filter((r) => r.status === 'FINISHED').length;

  return (
    <div
      className={`prevent-select relative min-h-[100dvh] w-full overflow-hidden text-white transition-colors duration-100 flex flex-col justify-between safe-top safe-bottom safe-x ${bgClass} ${borderClass} ${
        phase === 'RED_LOCK' && crackPct >= 55 ? 'animate-shake-ui' : ''
      }`}
    >
      {/* Glass Crack SVG Overlay */}
      <CrackOverlay crackMeter={crackPct} isRedLock={phase === 'RED_LOCK'} />

      {/* Top HUD Bar */}
      <div className="relative z-30 flex items-center justify-between pt-3 pb-2 pr-16">
        <button
          onClick={onLeaveToLobby}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/70 border border-zinc-800 text-zinc-300 active:scale-95"
          aria-label="Back to lobby"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-black/70 border border-zinc-800 px-3 py-1 font-mono text-[11px] font-bold text-zinc-200">
            R{match.roundNumber} · {finishedCount}/{runners.length} FIN
          </span>

          {settings.penaltyMode === 'three_strike' && (
            <div className="flex items-center gap-1 rounded-full bg-black/70 border border-zinc-800 px-2.5 py-1">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className={`h-3 w-3 rounded-full ${
                    idx < selfPlayer.strikes ? 'bg-neonRed' : 'bg-zinc-700'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sabotage Horn Incoming Toast */}
      {sabotageToast && (
        <div className="fixed left-1/2 top-16 z-40 -translate-x-1/2 flex items-center gap-2 rounded-full border-2 border-neonAmber bg-black px-4 py-2 text-sm font-black text-neonAmber shadow-xl animate-pulse">
          <Volume2 className="h-4 w-4" />
          <span>
            {sabotageToast.soundLabel}! from {sabotageToast.fromName}
          </span>
        </div>
      )}

      {/* Anti-Table Warning Banner */}
      {telemetry.tableWarning && phase === 'RED_LOCK' && !isFinished && (
        <div className="relative z-30 mx-auto my-1 flex items-center gap-2 rounded-2xl border-2 border-neonAmber bg-black/90 px-4 py-2 text-sm font-black text-neonAmber animate-pulse">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>{t.holdPhoneWarning}</span>
        </div>
      )}

      {/* Crazy Red Pose Command Cue */}
      {poseCommand && (phase === 'GRACE' || phase === 'SETTLE' || phase === 'RED_LOCK') && !isFinished && (
        <div
          className={`relative z-30 mx-auto my-1 flex items-center gap-2.5 rounded-2xl border-2 px-4 py-2 text-sm font-black ${
            poseCheckActive && !telemetry.poseValid
              ? 'border-neonRed bg-neonRed text-white animate-pulse'
              : 'border-neonCyan bg-black/85 text-neonCyan'
          }`}
        >
          {poseCommand === 'overhead' && <ArrowUp className="h-5 w-5" />}
          {poseCommand === 'horizontal' && <Smartphone className="h-5 w-5 rotate-90" />}
          {poseCommand === 'tilt_left' && <RotateCcw className="h-5 w-5" />}
          <span>{t.poseLabel[poseCommand]}</span>
          {poseCheckActive && telemetry.poseValid && (
            <CheckCircle2 className="h-4 w-4 text-neonGreen" />
          )}
        </div>
      )}

      {/* Center Giant Beacon & Crack Meter */}
      <div className="relative z-30 flex flex-1 flex-col items-center justify-center text-center px-2">
        {isFinished ? (
          <div className="flex flex-col items-center gap-4">
            <Trophy className="h-20 w-20 text-neonCyan drop-shadow-[0_0_24px_rgba(0,229,255,0.65)]" />
            <div className="text-5xl font-black tracking-tight text-neonCyan">{t.finished}</div>
            <div className="font-mono text-4xl font-black text-white">
              {formatRaceTime(selfPlayer.finishTimeMs)}
            </div>
            <div className="rounded-full bg-neonCyan/20 border border-neonCyan px-5 py-1.5 text-lg font-black text-neonCyan">
              RANK #{selfRank || 1}
            </div>
            <button
              onClick={onGoSpectator}
              className="mt-2 flex items-center gap-2 rounded-2xl bg-neonAmber px-6 py-3.5 text-base font-black text-black active:scale-95"
            >
              <Eye className="h-5 w-5" />
              WATCH &amp; SABOTAGE ({selfPlayer.sabotageCharges})
            </button>
          </div>
        ) : (
          <>
            <div
              className="text-6xl sm:text-7xl font-black tracking-tighter leading-none drop-shadow-lg transition-transform duration-100"
              style={{ color: accentColor }}
            >
              {bigLabel}
            </div>

            {/* GRACE depleting progress bar */}
            {phase === 'GRACE' && (
              <div className="mt-5 w-full max-w-xs">
                <div className="h-6 w-full overflow-hidden rounded-full bg-zinc-900 border-2 border-neonAmber">
                  <div
                    className="h-full bg-neonAmber transition-[width] duration-75"
                    style={{ width: `${Math.max(0, (1 - phaseProgress) * 100)}%` }}
                  />
                </div>
                <div className="mt-1.5 font-mono text-sm font-black text-neonAmber">
                  BRAKE! {(phaseRemainingMs / 1000).toFixed(2)}s
                </div>
              </div>
            )}

            {/* RED_LOCK Crack Meter Ring */}
            {(phase === 'RED_LOCK' || phase === 'SETTLE') && (
              <div className="relative mt-5 flex h-44 w-44 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 180 180">
                  <circle
                    cx="90"
                    cy="90"
                    r={ringRadius}
                    stroke="#27272a"
                    strokeWidth="14"
                    fill="rgba(0,0,0,0.45)"
                  />
                  <circle
                    cx="90"
                    cy="90"
                    r={ringRadius}
                    stroke={crackPct >= 75 ? '#FF1744' : crackPct >= 40 ? '#FFC400' : '#00E676'}
                    strokeWidth="14"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-75"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="font-mono text-4xl font-black text-white">{crackPct}%</div>
                  <div className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                    {telemetry.sneakDetected ? 'SNEAK!' : 'CRACK'}
                  </div>
                </div>
              </div>
            )}

            {/* GREEN Phase live runner telemetry */}
            {phase === 'GREEN' && (
              <div className="mt-5 flex flex-col items-center gap-2">
                {stepTelemetry.fakeShakeDetected && (
                  <div className="flex items-center gap-1.5 rounded-full bg-neonRed/90 px-3.5 py-1 text-xs font-black text-white">
                    <ShieldAlert className="h-4 w-4" />
                    {t.fakeShakeWarning}
                  </div>
                )}
                <div className="font-mono text-xs font-bold text-zinc-300">
                  Cadence: {stepTelemetry.cadenceHz.toFixed(1)} Hz
                  {settings.fakeOutEnabled && inFakeOut ? ' · AUDIO FAKE-OUT!' : ''}
                </div>
              </div>
            )}

            {/* Live Progress Chips */}
            <div className="mt-5 grid grid-cols-2 gap-3 w-full max-w-xs">
              <div className="rounded-2xl border border-zinc-800/80 bg-black/65 px-3 py-2.5">
                <div className="flex items-center justify-center gap-1 text-[10px] font-black uppercase text-zinc-400">
                  <Footprints className="h-3.5 w-3.5 text-neonGreen" /> Steps
                </div>
                <div className="mt-0.5 font-mono text-2xl font-black">
                  <span className={stepsReady ? 'text-neonGreen' : 'text-white'}>
                    {selfPlayer.steps}
                  </span>
                  <span className="text-sm text-zinc-500">/{requiredSteps}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800/80 bg-black/65 px-3 py-2.5">
                <div className="flex items-center justify-center gap-1 text-[10px] font-black uppercase text-zinc-400">
                  <Timer className="h-3.5 w-3.5 text-neonCyan" /> Green Time
                </div>
                <div className="mt-0.5 font-mono text-2xl font-black">
                  <span className={timeReady ? 'text-neonGreen' : 'text-white'}>
                    {(selfPlayer.greenElapsedMs / 1000).toFixed(1)}s
                  </span>
                  <span className="text-sm text-zinc-500">
                    /{settings.minGreenTimeSec.toFixed(0)}s
                  </span>
                </div>
              </div>
            </div>

            {/* Tiny race leader bar */}
            <div className="mt-4 flex flex-wrap justify-center gap-1.5 max-w-xs">
              {runners.slice(0, 6).map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1 rounded-full bg-black/60 border border-zinc-800 px-2 py-0.5 text-[10px] font-bold"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                  <span className="max-w-[54px] truncate">{r.nickname.replace(' (AI)', '')}</span>
                  <span className="font-mono text-zinc-400">
                    {r.status === 'FINISHED' ? 'FIN' : r.steps}
                  </span>
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Bottom Giant Action Area */}
      {!isFinished && (
        <div className="relative z-30 pb-3 pt-2">
          {settings.finishMode === 'steps' && (
            <button
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              disabled={!canHoldFinish}
              className={`relative overflow-hidden flex h-24 w-full flex-col items-center justify-center rounded-3xl border-4 font-black transition active:scale-[0.98] ${
                canHoldFinish
                  ? 'border-neonCyan bg-neonCyan/20 text-white shadow-[0_0_28px_rgba(0,229,255,0.4)]'
                  : 'border-zinc-800 bg-zinc-950/90 text-zinc-500'
              }`}
            >
              {/* Hold progress fill */}
              {isHolding && (
                <div
                  className="absolute inset-y-0 left-0 bg-neonCyan/65 transition-[width] duration-75"
                  style={{ width: `${holdProgress * 100}%` }}
                />
              )}
              <div className="relative z-10 flex items-center gap-2 text-2xl tracking-tight">
                {!canHoldFinish && <Lock className="h-6 w-6" />}
                <span>
                  {isHolding
                    ? `HOLDING… ${(holdProgress * 1.2).toFixed(1)}s`
                    : `${t.holdToFinish} (1.2s)`}
                </span>
              </div>
              <div className="relative z-10 mt-0.5 text-[11px] font-bold">
                {finishLockedByPhase
                  ? 'Locked during RED / STATUE check'
                  : !stepsReady || !timeReady
                  ? `Need ${Math.max(0, requiredSteps - selfPlayer.steps)} steps & ${Math.max(
                      0,
                      (requiredGreenMs - selfPlayer.greenElapsedMs) / 1000
                    ).toFixed(1)}s green`
                  : 'READY! Hold steady to finish safely'}
              </div>
            </button>
          )}

          {settings.finishMode === 'qr' && (
            <button
              onClick={onOpenQrScanner}
              disabled={!canScanQr}
              className={`flex h-24 w-full flex-col items-center justify-center gap-1 rounded-3xl border-4 font-black active:scale-[0.98] ${
                canScanQr
                  ? 'border-neonCyan bg-neonCyan text-black shadow-[0_0_28px_rgba(0,229,255,0.45)]'
                  : 'border-zinc-800 bg-zinc-950/90 text-zinc-500'
              }`}
            >
              <div className="flex items-center gap-2 text-2xl">
                {canScanQr ? <QrCode className="h-7 w-7" /> : <Lock className="h-6 w-6" />}
                <span>{t.scanFinishQr}</span>
              </div>
              <div className="text-[11px] font-bold opacity-80">
                {canScanQr ? 'Safe finish freeze activates while scanning' : 'Locked during RED'}
              </div>
            </button>
          )}

          {settings.finishMode === 'judge' && (
            <div className="flex h-20 w-full flex-col items-center justify-center rounded-3xl border-2 border-zinc-800 bg-zinc-950/90 text-center">
              <div className="text-sm font-black text-neonAmber">JUDGE / SPOTTER FINISH MODE</div>
              <div className="text-xs text-zinc-400">
                Cross the finish line — your Judge taps your name!
              </div>
            </div>
          )}
        </div>
      )}

      {/* Booming 3 - 2 - 1 - RUN! Countdown Overlay */}
      {phase === 'COUNTDOWN' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 text-center">
          <div className="text-[120px] font-black leading-none text-neonGreen drop-shadow-[0_0_40px_rgba(0,230,118,0.65)] animate-pulse">
            {countdownDigit}
          </div>
          <div className="mt-4 text-xl font-black uppercase tracking-widest text-zinc-300">
            {match.isTiebreaker ? 'SUDDEN-DEATH TIEBREAKER!' : `ROUND ${match.roundNumber}`}
          </div>
        </div>
      )}

      {/* Push-Back / Freeze 5s Penalty Overlay */}
      {isPenalized && !isEliminated && !isFinished && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-neonRed/90 p-6 text-center text-white">
          <ShieldAlert className="h-20 w-20 animate-bounce" />
          <div className="mt-3 text-4xl font-black">{t.pushBackMsg}</div>
          <div className="mt-4 font-mono text-7xl font-black">
            {(penaltyRemainingMs / 1000).toFixed(1)}s
          </div>
          <div className="mt-3 text-sm font-bold opacity-90">
            Step count adjusted — stay ready to sprint!
          </div>
        </div>
      )}

      {/* Eliminated Overlay */}
      {isEliminated && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/95 p-6 text-center text-white">
          <div className="text-5xl font-black text-neonRed">{t.eliminated}</div>
          <p className="mt-3 max-w-xs text-sm text-zinc-300">
            Your glass shattered! Switch to Ghost Spectator to sabotage friends with horns.
          </p>
          <button
            onClick={onGoSpectator}
            className="mt-6 flex items-center gap-2 rounded-2xl bg-neonAmber px-6 py-4 text-lg font-black text-black active:scale-95"
          >
            <Eye className="h-6 w-6" />
            GHOST SPECTATOR ({selfPlayer.sabotageCharges})
          </button>
        </div>
      )}
    </div>
  );
};

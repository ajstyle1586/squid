import React from 'react';
import {
  Activity,
  Bug,
  Footprints,
  Flag,
  RefreshCw,
  Vibrate,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import type { RoundPhase, SensorTelemetry, StepTelemetry } from '../types/game';

interface SensorDebugDrawerProps {
  open: boolean;
  onToggle: () => void;
  telemetry: SensorTelemetry;
  stepTelemetry: StepTelemetry;
  syncOffsetMs: number;
  rttMs: number;
  currentPhase: RoundPhase;
  phaseOverride: RoundPhase | null;
  onSimStep: () => void;
  onSimShakeBurst: () => void;
  onSimSneak: () => void;
  onSimFinish: () => void;
  onForcePhase: (phase: RoundPhase | null) => void;
  onTestVibrate: () => void;
}

export const SensorDebugDrawer: React.FC<SensorDebugDrawerProps> = ({
  open,
  onToggle,
  telemetry,
  stepTelemetry,
  syncOffsetMs,
  rttMs,
  currentPhase,
  phaseOverride,
  onSimStep,
  onSimShakeBurst,
  onSimSneak,
  onSimFinish,
  onForcePhase,
  onTestVibrate,
}) => {
  return (
    <>
      {/* Corner Toggle Pill */}
      <button
        onClick={onToggle}
        className="fixed right-3 top-3 z-40 flex h-10 items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-950/85 px-3 text-xs font-bold text-zinc-200 backdrop-blur active:scale-95 safe-top"
        style={{ marginTop: 'max(0px, var(--sat))' }}
        aria-label="Toggle Sensor Debug Drawer"
      >
        <Bug className="h-4 w-4 text-neonCyan" />
        <span className="hidden sm:inline">Test</span>
      </button>

      {open && (
        <div className="fixed inset-x-0 bottom-0 z-50 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t-2 border-neonCyan/60 bg-zinc-950/98 p-4 shadow-2xl backdrop-blur-lg safe-bottom">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-neonCyan" />
              <h3 className="text-base font-black tracking-wide text-white">
                SENSOR DEBUG &amp; TEST LAB
              </h3>
            </div>
            <button
              onClick={onToggle}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-800 text-white active:scale-95"
              aria-label="Close debug drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Live Readouts Grid */}
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-4">
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">RAW (X/Y/Z)</div>
              <div className="mt-0.5 text-white font-bold">
                {telemetry.rawX} / {telemetry.rawY} / {telemetry.rawZ}
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">
                LIN ({telemetry.usingGravityFilter ? 'HPF' : 'HW'})
              </div>
              <div className="mt-0.5 text-neonGreen font-bold">
                {telemetry.linX} / {telemetry.linY} / {telemetry.linZ}
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">BASELINE μ / σ</div>
              <div className="mt-0.5 text-white font-bold">
                {telemetry.baselineMean} / {telemetry.baselineStd}
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">RMS / DEADZONE</div>
              <div className="mt-0.5 font-bold text-neonAmber">
                {telemetry.rms} / {telemetry.deadzone}
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">CRACK METER</div>
              <div className="mt-0.5 text-neonRed font-bold">{telemetry.crackMeter.toFixed(1)}%</div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">STEPS / CADENCE</div>
              <div className="mt-0.5 text-neonCyan font-bold">
                {stepTelemetry.steps} / {stepTelemetry.cadenceHz} Hz
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">CLOCK OFFSET</div>
              <div className="mt-0.5 text-white font-bold">
                {syncOffsetMs >= 0 ? `+${syncOffsetMs}` : syncOffsetMs}ms (RTT {rttMs}ms)
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900 p-2.5">
              <div className="text-zinc-400">VIB MASK / VAR</div>
              <div
                className={`mt-0.5 font-bold ${
                  telemetry.vibrationBlocked ? 'text-neonAmber' : 'text-zinc-300'
                }`}
              >
                {telemetry.vibrationBlocked ? `BLOCK ${telemetry.vibrationBlockMsLeft}ms` : 'CLEAR'} ·{' '}
                {telemetry.variance.toFixed(3)}
              </div>
            </div>
          </div>

          {/* Flags row */}
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                telemetry.sensorActive
                  ? 'bg-neonGreen/20 text-neonGreen'
                  : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              {telemetry.sensorActive ? 'Sensor Live' : 'Desktop Sim Mode'}
            </span>
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-zinc-200">
              Phase: {currentPhase} {phaseOverride ? '(FORCED)' : ''}
            </span>
            {telemetry.sneakDetected && (
              <span className="rounded-full bg-neonRed/25 px-2.5 py-0.5 text-neonRed">
                SNEAK 1.5–2.5Hz
              </span>
            )}
            {telemetry.tableWarning && (
              <span className="rounded-full bg-neonAmber/25 px-2.5 py-0.5 text-neonAmber">
                TABLE WARNING
              </span>
            )}
            {stepTelemetry.fakeShakeDetected && (
              <span className="rounded-full bg-neonRed/25 px-2.5 py-0.5 text-neonRed">
                FAKE SHAKE &gt;5Hz
              </span>
            )}
            {telemetry.beta !== null && (
              <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-zinc-300">
                β:{telemetry.beta}° γ:{telemetry.gamma}°
              </span>
            )}
          </div>

          {/* Desktop Test Buttons */}
          <div className="mt-3">
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Desktop / Quick Test Actions
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <button
                onClick={onSimStep}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-neonGreen/20 py-2.5 px-3 text-xs font-black text-neonGreen border border-neonGreen/40 active:scale-95"
              >
                <Footprints className="h-4 w-4" /> Sim Step
              </button>
              <button
                onClick={onSimShakeBurst}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-neonRed/20 py-2.5 px-3 text-xs font-black text-neonRed border border-neonRed/40 active:scale-95"
              >
                <Zap className="h-4 w-4" /> Shake Burst
              </button>
              <button
                onClick={onSimSneak}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-neonAmber/20 py-2.5 px-3 text-xs font-black text-neonAmber border border-neonAmber/40 active:scale-95"
              >
                <Waves className="h-4 w-4" /> Sim Sneak
              </button>
              <button
                onClick={onSimFinish}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-neonCyan/20 py-2.5 px-3 text-xs font-black text-neonCyan border border-neonCyan/40 active:scale-95"
              >
                <Flag className="h-4 w-4" /> Sim Finish
              </button>
              <button
                onClick={onTestVibrate}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-zinc-800 py-2.5 px-3 text-xs font-black text-zinc-200 border border-zinc-700 active:scale-95 col-span-2 sm:col-span-1"
              >
                <Vibrate className="h-4 w-4" /> Vib Mask
              </button>
            </div>
          </div>

          {/* Force Phase Controls */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Force Phase Override</span>
              {phaseOverride && (
                <button
                  onClick={() => onForcePhase(null)}
                  className="flex items-center gap-1 text-neonCyan hover:underline"
                >
                  <RefreshCw className="h-3 w-3" /> Resume Synced Clock
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['GREEN', 'GRACE', 'SETTLE', 'RED_LOCK'] as RoundPhase[]).map((p) => (
                <button
                  key={p}
                  onClick={() => onForcePhase(phaseOverride === p ? null : p)}
                  className={`rounded-xl py-2 text-xs font-black border active:scale-95 transition ${
                    phaseOverride === p
                      ? p === 'GREEN'
                        ? 'bg-neonGreen text-black border-neonGreen'
                        : p === 'GRACE'
                        ? 'bg-neonAmber text-black border-neonAmber'
                        : 'bg-neonRed text-white border-neonRed'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-700'
                  }`}
                >
                  {p === 'RED_LOCK' ? 'RED' : p}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

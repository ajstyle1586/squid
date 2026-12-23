import React, { useEffect, useState } from 'react';
import { ShieldAlert, Smartphone } from 'lucide-react';
import type { CalibrationData, Language } from '../types/game';
import { TRANSLATIONS } from '../engine/i18n';
import type { SensorEngine } from '../engine/sensorEngine';

interface CalibrationScreenProps {
  sensorEngine: SensorEngine;
  language: Language;
  onComplete: (data: CalibrationData) => void;
  onSkip: () => void;
}

/**
 * 3-Second Auto-Calibration Screen before Round 1:
 * Measures resting natural hand tremor baselineMean & baselineStd,
 * plus displays the concise night-safety reminder banner.
 */
export const CalibrationScreen: React.FC<CalibrationScreenProps> = ({
  sensorEngine,
  language,
  onComplete,
  onSkip,
}) => {
  const [progress, setProgress] = useState(0);
  const [wave, setWave] = useState<number[]>(Array(24).fill(0.15));
  const [sampleCount, setSampleCount] = useState(0);
  const [result, setResult] = useState<CalibrationData | null>(null);
  const t = TRANSLATIONS[language];

  useEffect(() => {
    let finished = false;
    sensorEngine.setCallbacks({
      onCalibrationProgress: (prog, samples, liveMag) => {
        setProgress(prog);
        setSampleCount(samples);
        setWave((prev) => [...prev.slice(1), Math.min(2.5, Math.max(0.05, liveMag))]);
      },
      onCalibrationComplete: (data) => {
        if (finished) return;
        finished = true;
        setResult(data);
        setProgress(1);
        window.setTimeout(() => {
          onComplete(data);
        }, 550);
      },
    });
    sensorEngine.startCalibration(3000);

    return () => {
      sensorEngine.cancelCalibration();
    };
  }, [sensorEngine, onComplete]);

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white flex flex-col items-center justify-between safe-top safe-bottom safe-x py-8">
      {/* Night-Safety Reminder Banner */}
      <div className="w-full max-w-md rounded-2xl border-2 border-neonAmber/70 bg-neonAmber/10 px-4 py-3 flex items-start gap-2.5 text-xs font-bold text-neonAmber">
        <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
        <span>{t.safetyBanner}</span>
      </div>

      {/* Central Ring */}
      <div className="flex flex-col items-center gap-5 text-center my-auto">
        <div className="relative flex h-52 w-52 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200">
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke="#27272a"
              strokeWidth="12"
              fill="none"
            />
            <circle
              cx="100"
              cy="100"
              r={radius}
              stroke={result ? '#00E676' : '#00E5FF'}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-75"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Smartphone className={`h-10 w-10 ${result ? 'text-neonGreen' : 'text-neonCyan'}`} />
            <div className="mt-1 font-mono text-3xl font-black">
              {Math.round(progress * 100)}%
            </div>
            <div className="text-[11px] font-bold text-zinc-400">
              {result ? 'CALIBRATED!' : `${sampleCount} samples`}
            </div>
          </div>
        </div>

        <div className="max-w-xs">
          <h2 className="text-2xl font-black tracking-tight">
            Hold phone naturally in your hand and stand still
          </h2>
          <p className="mt-1.5 text-xs text-zinc-400">
            Learning your natural hand tremor so breathing &amp; tilts never trigger false outs.
          </p>
        </div>

        {/* Live Tremor Waveform Preview */}
        <div className="flex h-16 w-72 items-end justify-between gap-1 rounded-2xl border border-zinc-800 bg-zinc-950 px-3 py-2">
          {wave.map((val, i) => (
            <div
              key={i}
              className="w-2 rounded-full transition-all duration-75"
              style={{
                height: `${Math.min(100, Math.max(12, val * 75))}%`,
                backgroundColor: result ? '#00E676' : '#00E5FF',
                opacity: 0.35 + (i / wave.length) * 0.65,
              }}
            />
          ))}
        </div>

        {result && (
          <div className="font-mono text-xs text-neonGreen">
            Baseline μ={result.baselineMean.toFixed(3)} · σ={result.baselineStd.toFixed(3)}
          </div>
        )}
      </div>

      <button
        onClick={onSkip}
        className="rounded-xl border border-zinc-800 bg-zinc-950 px-5 py-2.5 text-xs font-bold text-zinc-400 active:scale-95"
      >
        Skip Calibration (Use Safe Default)
      </button>
    </div>
  );
};

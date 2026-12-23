import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CheckCircle2, Gavel } from 'lucide-react';
import type { MatchState } from '../types/game';
import { captureFrameFromVideo, formatRaceTime } from '../engine/mediaUtils';

interface JudgeScreenProps {
  match: MatchState;
  onTapRunnerFinish: (runnerId: string, snapDataUrl: string | null) => void;
  onBack: () => void;
}

/**
 * Judge / Spotter One-Tap Mode:
 * Huge vertical buttons for each active runner. Tapping locks their finish time
 * using serverClockOffset + optional single rear-camera Photo-Finish Snap!
 */
export const JudgeScreen: React.FC<JudgeScreenProps> = ({
  match,
  onTapRunnerFinish,
  onBack,
}) => {
  const [photoFinishOn, setPhotoFinishOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!photoFinishOn) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const startCam = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera unavailable');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 360 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraError(null);
      } catch {
        setCameraError('Camera permission denied');
        setPhotoFinishOn(false);
      }
    };
    void startCam();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [photoFinishOn]);

  const runners = Object.values(match.players).filter((p) => p.role === 'RUNNER');

  const handleTap = (runnerId: string) => {
    const snap = photoFinishOn ? captureFrameFromVideo(videoRef.current, 400) : null;
    onTapRunnerFinish(runnerId, snap);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-black text-white safe-top safe-bottom safe-x py-5">
      <div className="mx-auto max-w-lg flex flex-col gap-4">
        <div className="flex items-center justify-between pr-16">
          <button
            onClick={onBack}
            className="flex h-11 items-center gap-1.5 rounded-2xl bg-zinc-900 border border-zinc-800 px-3.5 text-sm font-black active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <div className="flex items-center gap-2">
            <Gavel className="h-5 w-5 text-neonAmber" />
            <span className="text-lg font-black">JUDGE VIEW</span>
          </div>
        </div>

        {/* Photo-Finish Snap Toggle */}
        <button
          onClick={() => setPhotoFinishOn((v) => !v)}
          className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-sm font-black ${
            photoFinishOn
              ? 'border-neonCyan bg-neonCyan/15 text-neonCyan'
              : 'border-zinc-800 bg-zinc-950 text-zinc-300'
          }`}
        >
          <span className="flex items-center gap-2">
            <Camera className="h-5 w-5" /> Photo-Finish Snap
          </span>
          <span className="rounded-full bg-black px-2.5 py-0.5 text-xs">
            {photoFinishOn ? 'LIVE' : 'OFF'}
          </span>
        </button>

        {cameraError && (
          <div className="rounded-xl bg-neonRed/20 border border-neonRed/50 px-3 py-2 text-xs text-neonRed font-bold">
            {cameraError}
          </div>
        )}

        {photoFinishOn && (
          <div className="overflow-hidden rounded-2xl border-2 border-neonCyan/60 bg-zinc-950">
            <video ref={videoRef} playsInline muted autoPlay className="h-40 w-full object-cover" />
          </div>
        )}

        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Tap a runner the instant they cross the line
        </div>

        <div className="flex flex-col gap-3">
          {runners.map((r) => {
            const finished = r.status === 'FINISHED';
            return (
              <button
                key={r.id}
                disabled={finished}
                onClick={() => handleTap(r.id)}
                className={`flex items-center justify-between rounded-3xl border-4 px-5 py-6 text-left transition active:scale-[0.98] ${
                  finished
                    ? 'border-neonCyan/60 bg-neonCyan/10 text-neonCyan'
                    : 'border-zinc-700 bg-zinc-900 text-white hover:border-neonGreen'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-6 w-6 rounded-full shrink-0"
                    style={{ backgroundColor: r.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-2xl font-black truncate">{r.nickname}</div>
                    <div className="text-xs font-mono text-zinc-400">
                      {finished
                        ? `LOCKED · ${formatRaceTime(r.finishTimeMs)}`
                        : `${r.steps} steps · ${Math.round(r.crackMeter)}% crack`}
                    </div>
                  </div>
                </div>
                {finished ? (
                  <CheckCircle2 className="h-8 w-8 shrink-0 text-neonCyan" />
                ) : (
                  <span className="rounded-2xl bg-neonGreen px-4 py-2 text-sm font-black text-black shrink-0">
                    FINISH
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

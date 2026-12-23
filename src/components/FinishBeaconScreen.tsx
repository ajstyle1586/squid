import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { getSyncedNow } from '../engine/clockSync';
import {
  createFinishQrPayload,
  getQrSlot,
  getQrSlotRemainingMs,
  serializeFinishQr,
} from '../engine/qrToken';
import { QR_SLOT_MS } from '../types/game';

interface FinishBeaconScreenProps {
  roomCode: string;
  roomSecret: string;
  onBack: () => void;
}

/**
 * Pure white, ultra-high-contrast backlit QR beacon for a spare phone at the Finish Line.
 * Rotates every 4 seconds using deterministic roomSecret + slot hash to defeat old screenshots.
 */
export const FinishBeaconScreen: React.FC<FinishBeaconScreenProps> = ({
  roomCode,
  roomSecret,
  onBack,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [slot, setSlot] = useState<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(QR_SLOT_MS);
  const [tokenPreview, setTokenPreview] = useState<string>('');

  useEffect(() => {
    let lastSlot = -1;
    let active = true;

    const tick = () => {
      if (!active) return;
      const now = getSyncedNow();
      const currentSlot = getQrSlot(now);
      setRemainingMs(getQrSlotRemainingMs(now));

      if (currentSlot !== lastSlot) {
        lastSlot = currentSlot;
        setSlot(currentSlot);
        const payload = createFinishQrPayload(roomCode, roomSecret, now);
        setTokenPreview(payload.token);
        const raw = serializeFinishQr(payload);
        QRCode.toDataURL(raw, {
          width: 480,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#000000', light: '#FFFFFF' },
        })
          .then((url) => {
            if (active) setQrDataUrl(url);
          })
          .catch(() => {});
      }
    };

    tick();
    const timer = window.setInterval(tick, 100);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [roomCode, roomSecret]);

  const progressPct = Math.max(0, Math.min(100, (remainingMs / QR_SLOT_MS) * 100));

  return (
    <div className="min-h-[100dvh] w-full bg-white text-black flex flex-col items-center justify-between safe-top safe-bottom safe-x py-5">
      <div className="w-full max-w-md flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex h-11 items-center gap-1.5 rounded-2xl bg-black px-4 text-sm font-black text-white active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="text-right">
          <div className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
            Finish Line Beacon
          </div>
          <div className="font-mono text-2xl font-black tracking-widest">
            {roomCode}
          </div>
        </div>
      </div>

      {/* Massive Rotating QR */}
      <div className="flex flex-col items-center gap-4 my-auto">
        <div className="rounded-3xl border-[6px] border-black bg-white p-3 shadow-2xl">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Rotating Finish Line QR Code"
              className="h-[min(78vw,340px)] w-[min(78vw,340px)] object-contain"
            />
          ) : (
            <div className="h-[min(78vw,340px)] w-[min(78vw,340px)] bg-zinc-200 animate-pulse rounded-2xl" />
          )}
        </div>

        {/* Slot Countdown Bar */}
        <div className="w-[min(78vw,340px)]">
          <div className="mb-1 flex items-center justify-between font-mono text-xs font-black">
            <span>ROTATES IN {(remainingMs / 1000).toFixed(1)}s</span>
            <span className="text-zinc-500">
              #{slot % 1000} · {tokenPreview.slice(0, 6)}
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-zinc-200 border border-black/20">
            <div
              className="h-full bg-black transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Placement Safety Tip */}
      <div className="w-full max-w-md flex items-start gap-2.5 rounded-2xl border-2 border-black bg-amber-300 px-4 py-3 text-xs font-black text-black">
        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
        <span>
          Place beacon ~1.5–2m to the side of the lane so runners cross past it safely. Turn
          screen brightness to 100%.
        </span>
      </div>
    </div>
  );
};

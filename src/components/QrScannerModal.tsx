import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, QrCode, X, AlertTriangle } from 'lucide-react';
import { verifyFinishQr } from '../engine/qrToken';
import { getSyncedNow } from '../engine/clockSync';

interface QrScannerModalProps {
  open: boolean;
  roomCode: string;
  roomSecret: string;
  onClose: () => void;
  onSuccess: (rawPayload: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

/**
 * Dual-engine QR scanner:
 * 1. Native BarcodeDetector API (fast hardware-accelerated on Chrome/Android)
 * 2. jsQR canvas fallback (works everywhere including iOS Safari)
 * Always stops all camera MediaStreamTracks on unmount or close.
 */
export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  roomCode,
  roomSecret,
  onClose,
  onSuccess,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanHint, setScanHint] = useState<string>('Point at the bright white Finish Beacon QR');
  const [engineLabel, setEngineLabel] = useState<'BarcodeDetector' | 'jsQR'>('jsQR');
  const handledRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    handledRef.current = false;
    setError(null);
    setScanHint('Point at the bright white Finish Beacon QR');

    let cancelled = false;

    const cleanup = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        streamRef.current = null;
      }
    };

    const startScanner = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera unavailable on this device/browser.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        let detector: BarcodeDetectorLike | null = null;
        if (typeof window !== 'undefined' && window.BarcodeDetector) {
          try {
            detector = new window.BarcodeDetector({ formats: ['qr_code'] });
            setEngineLabel('BarcodeDetector');
          } catch {
            detector = null;
            setEngineLabel('jsQR');
          }
        } else {
          setEngineLabel('jsQR');
        }

        const handleCode = (raw: string) => {
          if (handledRef.current || cancelled) return;
          const result = verifyFinishQr(raw, roomCode, roomSecret, getSyncedNow());
          if (result.valid) {
            handledRef.current = true;
            cleanup();
            onSuccess(raw);
          } else {
            setScanHint(result.reason || 'Invalid QR — keep scanning!');
          }
        };

        let lastScanAt = 0;
        const scanLoop = async (ts: number) => {
          if (cancelled || handledRef.current) return;
          if (ts - lastScanAt >= 120 && video.readyState >= 2) {
            lastScanAt = ts;
            if (detector) {
              try {
                const codes = await detector.detect(video);
                if (codes.length > 0 && codes[0].rawValue) {
                  handleCode(codes[0].rawValue);
                }
              } catch {
                detector = null;
                setEngineLabel('jsQR');
              }
            } else {
              const canvas = canvasRef.current;
              if (canvas && video.videoWidth > 0) {
                const w = Math.min(480, video.videoWidth);
                const h = Math.round((video.videoHeight / video.videoWidth) * w);
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, w, h);
                  const img = ctx.getImageData(0, 0, w, h);
                  const decoded = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
                  if (decoded?.data) {
                    handleCode(decoded.data);
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      } catch {
        setError('Camera permission denied. Enable camera or switch to Step-Gated finish.');
      }
    };

    void startScanner();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [open, roomCode, roomSecret, onSuccess]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95 safe-top safe-bottom safe-x">
      <div className="flex items-center justify-between py-3">
        <div className="flex items-center gap-2">
          <QrCode className="h-6 w-6 text-neonCyan" />
          <span className="text-lg font-black tracking-wide">SCAN FINISH QR</span>
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-mono text-zinc-300">
            {engineLabel}
          </span>
        </div>
        <button
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-800 text-white active:scale-95"
          aria-label="Close scanner"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-3xl border-2 border-neonCyan/70 bg-zinc-950">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Viewfinder frame */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-56 w-56 rounded-3xl border-4 border-neonCyan shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        </div>

        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center">
            <AlertTriangle className="h-12 w-12 text-neonAmber" />
            <p className="text-base font-bold text-white">{error}</p>
            <button
              onClick={onClose}
              className="mt-2 rounded-2xl bg-white px-6 py-3 text-sm font-black text-black"
            >
              CLOSE
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-zinc-900 px-4 py-3 text-sm">
        <div className="flex items-center gap-2 text-zinc-200">
          <Camera className="h-4 w-4 text-neonCyan shrink-0" />
          <span className="font-semibold">{scanHint}</span>
        </div>
        <span className="shrink-0 font-mono text-xs text-zinc-400">Room {roomCode}</span>
      </div>
    </div>
  );
};

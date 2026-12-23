/**
 * Utility helpers for Screen Wake Lock API and ephemeral camera photo-finish snaps.
 * Always fails gracefully on browsers without support and cleans up tracks immediately.
 */

let wakeLockSentinel: WakeLockSentinel | null = null;
let wakeLockWanted = false;
let visibilityBound = false;

async function acquireLock(): Promise<void> {
  if (!wakeLockWanted) return;
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {
    // Permission denied or low-battery mode — ignore safely
  }
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'visible' && wakeLockWanted) {
    void acquireLock();
  }
}

export async function requestWakeLock(): Promise<void> {
  wakeLockWanted = true;
  if (!visibilityBound && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = true;
  }
  await acquireLock();
}

export async function releaseWakeLock(): Promise<void> {
  wakeLockWanted = false;
  if (visibilityBound && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    visibilityBound = false;
  }
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore already released
    }
    wakeLockSentinel = null;
  }
}

/**
 * Captures a single lightweight low-res JPEG (~400px wide) snapshot and
 * IMMEDIATELY stops all MediaStreamTracks so camera LED shuts off cleanly.
 */
export async function captureQuickSnap(
  facingMode: 'user' | 'environment' = 'user',
  maxWidth = 400
): Promise<string | null> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return null;
  }
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 480 }, height: { ideal: 480 } },
      audio: false,
    });

    const video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.srcObject = stream;

    await video.play();
    // Wait briefly for camera auto-exposure to settle
    await new Promise((res) => setTimeout(res, 180));

    const vw = video.videoWidth || 320;
    const vh = video.videoHeight || 240;
    const scale = Math.min(1, maxWidth / vw);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    return dataUrl;
  } catch {
    return null;
  } finally {
    if (stream) {
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
    }
  }
}

/**
 * Captures a single frame directly from an already-running video element (for Judge view).
 */
export function captureFrameFromVideo(
  video: HTMLVideoElement | null,
  maxWidth = 400
): string | null {
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  try {
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.68);
  } catch {
    return null;
  }
}

export function formatRaceTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--.--s';
  const clamped = Math.max(0, ms);
  return `${(clamped / 1000).toFixed(2)}s`;
}

export function generateRoomCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return String(n);
}

export function generatePlayerId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

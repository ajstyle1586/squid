import { QR_SLOT_MS } from '../types/game';

export interface FinishQrPayload {
  roomId: string;
  slot: number;
  token: string;
}

/**
 * Deterministic fast hash (FNV-1a 32-bit mixed) for rotating 4-second QR finish tokens.
 * Zero async WebCrypto lag so it works identically on old Androids and iOS Safari.
 */
function deterministicHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`.slice(0, 10).toUpperCase();
}

export function deriveRoomSecret(roomCode: string): string {
  return `NR-${roomCode.trim().toUpperCase()}-V1`;
}

export function getQrSlot(syncedNow: number): number {
  return Math.floor(syncedNow / QR_SLOT_MS);
}

export function getQrSlotRemainingMs(syncedNow: number): number {
  return QR_SLOT_MS - (syncedNow % QR_SLOT_MS);
}

export function computeFinishToken(roomSecret: string, slot: number): string {
  return deterministicHash(`${roomSecret}:${slot}:NIGHTRUN`);
}

export function createFinishQrPayload(
  roomCode: string,
  roomSecret: string,
  syncedNow: number
): FinishQrPayload {
  const slot = getQrSlot(syncedNow);
  return {
    roomId: roomCode.trim().toUpperCase(),
    slot,
    token: computeFinishToken(roomSecret, slot),
  };
}

export function serializeFinishQr(payload: FinishQrPayload): string {
  return JSON.stringify(payload);
}

export interface QrVerifyResult {
  valid: boolean;
  reason?: string;
  payload?: FinishQrPayload;
}

/**
 * Verifies a scanned finish QR payload.
 * Accepts current slot OR previous slot (-1) to tolerate boundary transitions
 * while rejecting old screenshots.
 */
export function verifyFinishQr(
  rawText: string,
  expectedRoomCode: string,
  roomSecret: string,
  syncedNow: number
): QrVerifyResult {
  let parsed: Partial<FinishQrPayload>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, reason: 'Not a valid Night Run finish QR code.' };
  }

  if (!parsed.roomId || typeof parsed.slot !== 'number' || !parsed.token) {
    return { valid: false, reason: 'QR payload incomplete.' };
  }

  if (parsed.roomId.toUpperCase() !== expectedRoomCode.toUpperCase()) {
    return { valid: false, reason: `Wrong room code (got ${parsed.roomId}).` };
  }

  const currentSlot = getQrSlot(syncedNow);
  if (parsed.slot !== currentSlot && parsed.slot !== currentSlot - 1) {
    return { valid: false, reason: 'QR expired — scan the live beacon!' };
  }

  const expectedToken = computeFinishToken(roomSecret, parsed.slot);
  if (parsed.token !== expectedToken) {
    return { valid: false, reason: 'Invalid finish token.' };
  }

  return {
    valid: true,
    payload: {
      roomId: parsed.roomId.toUpperCase(),
      slot: parsed.slot,
      token: parsed.token,
    },
  };
}

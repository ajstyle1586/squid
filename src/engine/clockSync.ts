import type { Difficulty, PoseCommand, RoundPhase, ScheduledCycle } from '../types/game';
import { DIFFICULTY_PRESETS, SETTLE_MS } from '../types/game';

export interface SyncSample {
  rttMs: number;
  offsetMs: number;
}

/**
 * Estimates clock offset against the host/server using a 5-round median RTT/2 ping-pong exchange.
 * Every device derives synced time via getSyncedNow() = Date.now() + serverClockOffset.
 */
export class ClockSyncManager {
  private serverClockOffset = 0;
  private estimatedRttMs = 0;
  private samples: SyncSample[] = [];
  private maxSamples = 5;

  getOffset(): number {
    return this.serverClockOffset;
  }

  getRtt(): number {
    return this.estimatedRttMs;
  }

  getSyncedNow(): number {
    return Math.round(Date.now() + this.serverClockOffset);
  }

  reset(): void {
    this.serverClockOffset = 0;
    this.estimatedRttMs = 0;
    this.samples = [];
  }

  /**
   * Host calls this as authority (0 offset to self).
   */
  setAsAuthority(): void {
    this.serverClockOffset = 0;
    this.estimatedRttMs = 0;
    this.samples = [{ rttMs: 0, offsetMs: 0 }];
  }

  /**
   * Record one ping/pong exchange sample:
   * t0 = client send time (Date.now())
   * hostNow = host receipt/response time
   * t1 = client receive time (Date.now())
   */
  addSample(t0: number, hostNow: number, t1: number): { offsetMs: number; rttMs: number } {
    const rttMs = Math.max(0, t1 - t0);
    const midpoint = t0 + rttMs / 2;
    const offsetMs = hostNow - midpoint;

    this.samples.push({ rttMs, offsetMs });
    if (this.samples.length > this.maxSamples) {
      this.samples = this.samples.slice(this.samples.length - this.maxSamples);
    }

    const sortedOffsets = [...this.samples].map((s) => s.offsetMs).sort((a, b) => a - b);
    const sortedRtts = [...this.samples].map((s) => s.rttMs).sort((a, b) => a - b);
    const mid = Math.floor(sortedOffsets.length / 2);

    this.serverClockOffset =
      sortedOffsets.length % 2 === 0
        ? (sortedOffsets[mid - 1] + sortedOffsets[mid]) / 2
        : sortedOffsets[mid];

    this.estimatedRttMs =
      sortedRtts.length % 2 === 0
        ? (sortedRtts[mid - 1] + sortedRtts[mid]) / 2
        : sortedRtts[mid];

    return {
      offsetMs: Math.round(this.serverClockOffset),
      rttMs: Math.round(this.estimatedRttMs),
    };
  }
}

export const clockSync = new ClockSyncManager();

export function getSyncedNow(): number {
  return clockSync.getSyncedNow();
}

const POSE_COMMANDS: PoseCommand[] = ['overhead', 'horizontal', 'tilt_left'];

/**
 * Generates a pre-scheduled round cycle 600-800ms ahead of time so all phones
 * trigger audio and visual beacon transitions at the exact synced timestamp locally.
 */
export function buildScheduledCycle(
  cycleIndex: number,
  greenStartAt: number,
  difficulty: Difficulty,
  fakeOutEnabled: boolean,
  poseCommandsEnabled: boolean
): ScheduledCycle {
  const cfg = DIFFICULTY_PRESETS[difficulty];
  const greenDuration = Math.round(
    cfg.minGreenMs + Math.random() * (cfg.maxGreenMs - cfg.minGreenMs)
  );
  const redDuration = Math.round(
    cfg.minRedMs + Math.random() * (cfg.maxRedMs - cfg.minRedMs)
  );

  // ~30% chance of tape-stop heart-attack fake-out during GREEN (no penalties!)
  const isFakeOut = fakeOutEnabled && greenDuration >= 3200 && Math.random() < 0.3;
  const fakeOutDurationMs = 420;
  const fakeOutAt = isFakeOut
    ? greenStartAt + Math.round(1300 + Math.random() * Math.max(500, greenDuration - 2400))
    : null;

  // Every 3rd RED_LOCK (cycleIndex 2, 5, 8...) if pose commands enabled
  const poseCommand =
    poseCommandsEnabled && (cycleIndex + 1) % 3 === 0
      ? POSE_COMMANDS[Math.floor(cycleIndex / 3) % POSE_COMMANDS.length]
      : null;

  const stopAt = greenStartAt + greenDuration;
  const graceMs = cfg.graceMs;
  const settleMs = SETTLE_MS;
  const redEndAt = stopAt + graceMs + settleMs + redDuration;

  return {
    cycleIndex,
    greenStartAt,
    stopAt,
    graceMs,
    settleMs,
    redEndAt,
    isFakeOut,
    fakeOutAt,
    fakeOutDurationMs,
    poseCommand,
  };
}

export interface CycleEvaluation {
  phase: RoundPhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  progress: number; // 0..1
  remainingMs: number;
  inFakeOut: boolean;
  inFirstHalfOfGrace: boolean;
  poseCheckActive: boolean;
}

export function evaluateCyclePhase(
  cycle: ScheduledCycle | null,
  syncedNow: number,
  countdownStartAt: number | null,
  raceStartAt: number | null,
  override: RoundPhase | null
): CycleEvaluation {
  if (override) {
    return {
      phase: override,
      phaseStartedAt: syncedNow,
      phaseEndsAt: syncedNow + 4000,
      progress: 0.5,
      remainingMs: 2000,
      inFakeOut: false,
      inFirstHalfOfGrace: override === 'GRACE',
      poseCheckActive: false,
    };
  }

  if (countdownStartAt !== null && raceStartAt !== null && syncedNow < raceStartAt) {
    const total = Math.max(1, raceStartAt - countdownStartAt);
    const elapsed = Math.max(0, syncedNow - countdownStartAt);
    return {
      phase: 'COUNTDOWN',
      phaseStartedAt: countdownStartAt,
      phaseEndsAt: raceStartAt,
      progress: Math.min(1, elapsed / total),
      remainingMs: Math.max(0, raceStartAt - syncedNow),
      inFakeOut: false,
      inFirstHalfOfGrace: false,
      poseCheckActive: false,
    };
  }

  if (!cycle) {
    return {
      phase: 'IDLE',
      phaseStartedAt: syncedNow,
      phaseEndsAt: syncedNow,
      progress: 0,
      remainingMs: 0,
      inFakeOut: false,
      inFirstHalfOfGrace: false,
      poseCheckActive: false,
    };
  }

  const graceEnd = cycle.stopAt + cycle.graceMs;
  const settleEnd = graceEnd + cycle.settleMs;

  if (syncedNow < cycle.stopAt) {
    const total = Math.max(1, cycle.stopAt - cycle.greenStartAt);
    const elapsed = Math.max(0, syncedNow - cycle.greenStartAt);
    const inFakeOut =
      cycle.isFakeOut &&
      cycle.fakeOutAt !== null &&
      syncedNow >= cycle.fakeOutAt &&
      syncedNow < cycle.fakeOutAt + cycle.fakeOutDurationMs;

    return {
      phase: 'GREEN',
      phaseStartedAt: cycle.greenStartAt,
      phaseEndsAt: cycle.stopAt,
      progress: Math.min(1, elapsed / total),
      remainingMs: Math.max(0, cycle.stopAt - syncedNow),
      inFakeOut,
      inFirstHalfOfGrace: false,
      poseCheckActive: false,
    };
  }

  if (syncedNow < graceEnd) {
    const elapsed = syncedNow - cycle.stopAt;
    const progress = Math.min(1, elapsed / Math.max(1, cycle.graceMs));
    return {
      phase: 'GRACE',
      phaseStartedAt: cycle.stopAt,
      phaseEndsAt: graceEnd,
      progress,
      remainingMs: Math.max(0, graceEnd - syncedNow),
      inFakeOut: false,
      inFirstHalfOfGrace: elapsed <= cycle.graceMs * 0.5,
      poseCheckActive: false,
    };
  }

  if (syncedNow < settleEnd) {
    const elapsed = syncedNow - graceEnd;
    return {
      phase: 'SETTLE',
      phaseStartedAt: graceEnd,
      phaseEndsAt: settleEnd,
      progress: Math.min(1, elapsed / Math.max(1, cycle.settleMs)),
      remainingMs: Math.max(0, settleEnd - syncedNow),
      inFakeOut: false,
      inFirstHalfOfGrace: false,
      poseCheckActive: false,
    };
  }

  const total = Math.max(1, cycle.redEndAt - settleEnd);
  const elapsed = syncedNow - settleEnd;
  const poseCheckActive = Boolean(cycle.poseCommand) && elapsed >= 1000;

  return {
    phase: 'RED_LOCK',
    phaseStartedAt: settleEnd,
    phaseEndsAt: cycle.redEndAt,
    progress: Math.min(1, elapsed / total),
    remainingMs: Math.max(0, cycle.redEndAt - syncedNow),
    inFakeOut: false,
    inFirstHalfOfGrace: false,
    poseCheckActive,
  };
}

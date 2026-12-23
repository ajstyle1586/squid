import type {
  CalibrationData,
  Difficulty,
  PoseCommand,
  RoundPhase,
  SensorTelemetry,
} from '../types/game';
import { DIFFICULTY_PRESETS } from '../types/game';
import { StepDetector } from './stepDetector';

export interface SensorCallbacks {
  onTelemetry?: (telemetry: SensorTelemetry) => void;
  onCrackPenalty?: (reason: 'crack' | 'burst' | 'sneak' | 'table' | 'pose') => void;
  onSneakTick?: () => void;
  onStepChange?: (steps: number, cadenceHz: number, fakeShake: boolean) => void;
  onCalibrationProgress?: (progress: number, samples: number, liveMag: number) => void;
  onCalibrationComplete?: (data: CalibrationData) => void;
}

/**
 * Self-vibration ignore mask (CRITICAL).
 * Wraps EVERY navigator.vibrate call so the phone's own motor never causes false eliminations.
 */
let vibrationBlockUntil = 0;

export function safeVibrate(pattern: number | number[]): boolean {
  const arr = Array.isArray(pattern) ? pattern : [pattern];
  const totalDurationMs = arr.reduce((sum, n) => sum + (Number.isFinite(n) && n > 0 ? n : 0), 0);
  vibrationBlockUntil = Math.max(vibrationBlockUntil, performance.now() + totalDurationMs + 120);

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export function isVibrationBlocked(nowMs = performance.now()): boolean {
  return nowMs < vibrationBlockUntil;
}

export function getVibrationBlockMsLeft(nowMs = performance.now()): number {
  return Math.max(0, Math.round(vibrationBlockUntil - nowMs));
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const DEFAULT_CALIBRATION: CalibrationData = {
  baselineMean: 0.18,
  baselineStd: 0.08,
  calibratedAt: 0,
  sampleCount: 0,
};

export interface PermissionResult {
  motion: 'granted' | 'denied' | 'unsupported';
  orientation: 'granted' | 'denied' | 'unsupported';
}

interface DeviceMotionEventiOS {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

interface DeviceOrientationEventiOS {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export async function requestSensorPermissions(): Promise<PermissionResult> {
  let motion: PermissionResult['motion'] = 'unsupported';
  let orientation: PermissionResult['orientation'] = 'unsupported';

  if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
    const DME = window.DeviceMotionEvent as unknown as DeviceMotionEventiOS;
    if (typeof DME.requestPermission === 'function') {
      try {
        const res = await DME.requestPermission();
        motion = res === 'granted' ? 'granted' : 'denied';
      } catch {
        motion = 'denied';
      }
    } else {
      motion = 'granted';
    }
  }

  if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
    const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventiOS;
    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        orientation = res === 'granted' ? 'granted' : 'denied';
      } catch {
        orientation = 'denied';
      }
    } else {
      orientation = 'granted';
    }
  }

  return { motion, orientation };
}

/**
 * Human-physics safe motion sensor engine implementing:
 * 1. Gravity removal (event.acceleration preferred; 1st-order high-pass filter fallback)
 * 2. 3-second auto-calibration clamped to realistic bounds
 * 3. 250ms rolling RMS crack/shake meter (0-100%)
 * 4. Anti-table / put-down check (<0.015 variance for >1.5s warning, >2.5s gentle fill)
 * 5. Anti-slow-walk sneak detector (1.5-2.5 Hz rhythmic peaks in 1.5s window)
 * 6. Self-vibration ignore mask
 * 7. Lenient orientation pose validator (±35° tolerance)
 */
export class SensorEngine {
  private callbacks: SensorCallbacks;
  private stepDetector = new StepDetector();

  // Gravity filter state
  private gx = 0;
  private gy = 0;
  private gz = 0;
  private gravityInitialized = false;
  private usingGravityFilter = false;

  // Calibration state
  private calibration: CalibrationData = { ...DEFAULT_CALIBRATION };
  private isCalibrating = false;
  private calStartAt = 0;
  private calDurationMs = 3000;
  private calSamples: number[] = [];

  // Rolling buffers
  private rmsBuffer: Array<{ t: number; mag: number }> = [];
  private sneakPeaks: number[] = [];
  private prevMagForSneak = 0;
  private prevSlopeForSneak = 0;
  private lastSneakPeakAt = 0;
  private lastSneakTickEmitAt = 0;

  // Table check state
  private lowVarSince: number | null = null;
  private varBuffer: Array<{ t: number; mag: number }> = [];

  // Orientation state
  private beta: number | null = null;
  private gamma: number | null = null;

  // Active game state fed in from UI loop
  private phase: RoundPhase = 'IDLE';
  private difficulty: Difficulty = 'normal';
  private safeFinishFreeze = false;
  private poseCommand: PoseCommand | null = null;
  private poseCheckActive = false;
  private poseBadSince: number | null = null;
  private penaltyLocked = false;
  private crackMeter = 0;
  private lastSampleAt = 0;
  private lastUiEmitAt = 0;
  private sensorActive = false;
  private lastEventReceivedAt = 0;
  private lastRaw = { x: 0, y: 0, z: 0 };
  private lastLin = { x: 0, y: 0, z: 0 };
  private lastMag = 0;
  private lastRms = 0;
  private lastVariance = 0;
  private burstSince: number | null = null;
  private sneakDetectedUntil = 0;
  private tableWarning = false;
  private tablePenaltyActive = false;
  private poseValid = true;
  private running = false;
  private simTickTimer: number | null = null;

  // Bound listeners
  private handleMotionBound: (e: DeviceMotionEvent) => void;
  private handleOrientationBound: (e: DeviceOrientationEvent) => void;

  constructor(callbacks: SensorCallbacks = {}) {
    this.callbacks = callbacks;
    this.handleMotionBound = this.handleMotion.bind(this);
    this.handleOrientationBound = this.handleOrientation.bind(this);
  }

  setCallbacks(callbacks: SensorCallbacks): void {
    this.callbacks = callbacks;
  }

  getCalibration(): CalibrationData {
    return this.calibration;
  }

  setCalibration(data: CalibrationData): void {
    this.calibration = {
      baselineMean: clamp(data.baselineMean, 0.05, 0.6),
      baselineStd: clamp(data.baselineStd, 0.03, 0.35),
      calibratedAt: data.calibratedAt,
      sampleCount: data.sampleCount,
    };
  }

  getCrackMeter(): number {
    return this.crackMeter;
  }

  getSteps(): number {
    return this.stepDetector.getTelemetry().steps;
  }

  getStepDetector(): StepDetector {
    return this.stepDetector;
  }

  resetRound(): void {
    this.crackMeter = 0;
    this.rmsBuffer = [];
    this.sneakPeaks = [];
    this.varBuffer = [];
    this.lowVarSince = null;
    this.burstSince = null;
    this.poseBadSince = null;
    this.sneakDetectedUntil = 0;
    this.tableWarning = false;
    this.tablePenaltyActive = false;
    this.poseValid = true;
    this.penaltyLocked = false;
    this.stepDetector.reset();
    this.emitTelemetry(performance.now());
  }

  resetCrackMeter(): void {
    this.crackMeter = 0;
    this.rmsBuffer = [];
    this.burstSince = null;
    this.sneakPeaks = [];
    this.poseBadSince = null;
    this.lowVarSince = null;
    this.tableWarning = false;
    this.tablePenaltyActive = false;
  }

  applyStepPenalty(subtractSteps: number): number {
    const newSteps = this.stepDetector.applyPenalty(subtractSteps);
    const t = this.stepDetector.getTelemetry();
    this.callbacks.onStepChange?.(t.steps, t.cadenceHz, t.fakeShakeDetected);
    return newSteps;
  }

  updateGameState(params: {
    phase: RoundPhase;
    difficulty: Difficulty;
    safeFinishFreeze: boolean;
    poseCommand: PoseCommand | null;
    poseCheckActive: boolean;
    penaltyLocked: boolean;
  }): void {
    const prevPhase = this.phase;
    this.phase = params.phase;
    this.difficulty = params.difficulty;
    this.safeFinishFreeze = params.safeFinishFreeze;
    this.poseCommand = params.poseCommand;
    this.poseCheckActive = params.poseCheckActive;
    this.penaltyLocked = params.penaltyLocked;

    if (params.phase === 'GREEN' && prevPhase !== 'GREEN') {
      // Smoothly clear warnings when entering GREEN
      this.lowVarSince = null;
      this.tableWarning = false;
      this.tablePenaltyActive = false;
      this.burstSince = null;
      this.poseBadSince = null;
      this.poseValid = true;
      this.sneakPeaks = [];
    }
    if (params.phase === 'RED_LOCK' && prevPhase !== 'RED_LOCK') {
      this.lowVarSince = null;
      this.burstSince = null;
    }
  }

  start(): void {
    if (this.running || typeof window === 'undefined') return;
    this.running = true;
    this.lastSampleAt = performance.now();

    if ('DeviceMotionEvent' in window) {
      window.addEventListener('devicemotion', this.handleMotionBound, { passive: true });
    }
    if ('DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', this.handleOrientationBound, { passive: true });
    }

    // Keep decay/UI smooth even on desktop devices without devicemotion events
    this.simTickTimer = window.setInterval(() => {
      const now = performance.now();
      if (now - this.lastEventReceivedAt > 250) {
        this.sensorActive = false;
        this.decayWhenIdle(now);
        if (this.isCalibrating) {
          // Provide subtle synthetic tremor preview if desktop has no hardware sensor
          const fakeMag = 0.14 + Math.random() * 0.08;
          this.handleCalibrationSample(fakeMag, now);
        }
        this.emitTelemetry(now);
      }
    }, 80);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('devicemotion', this.handleMotionBound);
      window.removeEventListener('deviceorientation', this.handleOrientationBound);
      if (this.simTickTimer !== null) {
        window.clearInterval(this.simTickTimer);
        this.simTickTimer = null;
      }
    }
    this.isCalibrating = false;
  }

  startCalibration(durationMs = 3000): void {
    this.isCalibrating = true;
    this.calStartAt = performance.now();
    this.calDurationMs = durationMs;
    this.calSamples = [];
  }

  cancelCalibration(): void {
    this.isCalibrating = false;
    this.calSamples = [];
  }

  private handleCalibrationSample(mag: number, now: number): void {
    this.calSamples.push(mag);
    const elapsed = now - this.calStartAt;
    const progress = clamp(elapsed / this.calDurationMs, 0, 1);
    this.callbacks.onCalibrationProgress?.(progress, this.calSamples.length, mag);

    if (elapsed >= this.calDurationMs) {
      this.isCalibrating = false;
      const n = this.calSamples.length || 1;
      const mean = this.calSamples.reduce((s, v) => s + v, 0) / n;
      const variance =
        this.calSamples.reduce((s, v) => s + (v - mean) * (v - mean), 0) / n;
      const std = Math.sqrt(Math.max(0, variance));

      // Clamp to realistic safe bounds so flat bench or broken sensor never breaks thresholds
      const data: CalibrationData = {
        baselineMean: clamp(mean, 0.05, 0.6),
        baselineStd: clamp(std, 0.03, 0.35),
        calibratedAt: Date.now(),
        sampleCount: this.calSamples.length,
      };
      this.calibration = data;
      this.callbacks.onCalibrationComplete?.(data);
    }
  }

  private handleOrientation(e: DeviceOrientationEvent): void {
    this.beta = typeof e.beta === 'number' ? e.beta : null;
    this.gamma = typeof e.gamma === 'number' ? e.gamma : null;
  }

  private handleMotion(e: DeviceMotionEvent): void {
    const now = performance.now();
    this.lastEventReceivedAt = now;
    this.sensorActive = true;

    // Self-vibration ignore mask: discard ALL samples while vibration motor settles
    if (isVibrationBlocked(now)) {
      this.lastSampleAt = now;
      return;
    }

    const acc = e.acceleration;
    const accG = e.accelerationIncludingGravity;

    let lx = 0;
    let ly = 0;
    let lz = 0;
    let rx = 0;
    let ry = 0;
    let rz = 0;

    if (accG) {
      rx = accG.x ?? 0;
      ry = accG.y ?? 0;
      rz = accG.z ?? 0;
    }

    if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
      // Device provides linear acceleration with gravity already removed
      this.usingGravityFilter = false;
      lx = acc.x;
      ly = acc.y;
      lz = acc.z;
    } else if (accG && (accG.x !== null || accG.y !== null || accG.z !== null)) {
      // 1st-order high-pass filter fallback to remove gravity
      this.usingGravityFilter = true;
      const ax = accG.x ?? 0;
      const ay = accG.y ?? 0;
      const az = accG.z ?? 0;
      if (!this.gravityInitialized) {
        this.gx = ax;
        this.gy = ay;
        this.gz = az;
        this.gravityInitialized = true;
      } else {
        this.gx = 0.8 * this.gx + 0.2 * ax;
        this.gy = 0.8 * this.gy + 0.2 * ay;
        this.gz = 0.8 * this.gz + 0.2 * az;
      }
      lx = ax - this.gx;
      ly = ay - this.gy;
      lz = az - this.gz;
    } else {
      return;
    }

    this.lastRaw = { x: rx, y: ry, z: rz };
    this.lastLin = { x: lx, y: ly, z: lz };
    const mag = Math.sqrt(lx * lx + ly * ly + lz * lz);
    this.processMagnitudeSample(mag, now);
  }

  /**
   * Shared physics pipeline for real hardware events AND Desktop Test Drawer simulations.
   */
  public processMagnitudeSample(mag: number, now = performance.now()): void {
    const dtSec = clamp((now - this.lastSampleAt) / 1000, 0.005, 0.25);
    this.lastSampleAt = now;
    this.lastMag = mag;

    if (this.isCalibrating) {
      this.handleCalibrationSample(mag, now);
      this.emitTelemetry(now);
      return;
    }

    // Update 250ms rolling RMS buffer
    this.rmsBuffer.push({ t: now, mag });
    const rmsCutoff = now - 250;
    while (this.rmsBuffer.length > 0 && this.rmsBuffer[0].t < rmsCutoff) {
      this.rmsBuffer.shift();
    }
    const meanSq =
      this.rmsBuffer.reduce((s, item) => s + item.mag * item.mag, 0) /
      Math.max(1, this.rmsBuffer.length);
    const rms = Math.sqrt(meanSq);
    this.lastRms = rms;

    // Update 1.5s variance buffer (for anti-table put-down detection)
    this.varBuffer.push({ t: now, mag });
    const varCutoff = now - 1500;
    while (this.varBuffer.length > 0 && this.varBuffer[0].t < varCutoff) {
      this.varBuffer.shift();
    }
    const vMean =
      this.varBuffer.reduce((s, item) => s + item.mag, 0) / Math.max(1, this.varBuffer.length);
    const variance =
      this.varBuffer.reduce((s, item) => s + (item.mag - vMean) * (item.mag - vMean), 0) /
      Math.max(1, this.varBuffer.length);
    this.lastVariance = variance;

    // Step counter runs during GREEN (and ignores when penalized)
    const stepCountingOn = this.phase === 'GREEN' && !this.penaltyLocked;
    const prevSteps = this.stepDetector.getTelemetry(now).steps;
    const stepTel = this.stepDetector.processSample(
      mag,
      this.calibration.baselineMean,
      this.calibration.baselineStd,
      stepCountingOn,
      now
    );
    if (stepTel.steps !== prevSteps || stepTel.fakeShakeDetected) {
      this.callbacks.onStepChange?.(stepTel.steps, stepTel.cadenceHz, stepTel.fakeShakeDetected);
    }

    const cfg = DIFFICULTY_PRESETS[this.difficulty];
    const deadzone = this.calibration.baselineMean + cfg.k * this.calibration.baselineStd;

    // Motion penalty checks disabled during GREEN, GRACE, IDLE, COUNTDOWN, ROUND_END, or safe finish freeze
    const activeRedCheck =
      !this.penaltyLocked &&
      !this.safeFinishFreeze &&
      (this.phase === 'RED_LOCK' || this.phase === 'SETTLE');

    if (!activeRedCheck) {
      this.crackMeter = Math.max(0, this.crackMeter - cfg.decayRate * dtSec);
      this.tableWarning = false;
      this.tablePenaltyActive = false;
      this.burstSince = null;
      this.lowVarSince = null;
      this.poseValid = true;
      this.poseBadSince = null;
      this.emitTelemetry(now);
      return;
    }

    // 1. SETTLE phase (300ms): forgive normal breathing/braking, only extreme spikes count
    if (this.phase === 'SETTLE') {
      const extremeThreshold = Math.max(deadzone * 3.4, 2.8);
      if (rms > extremeThreshold) {
        this.crackMeter = clamp(this.crackMeter + cfg.fillRate * (rms - extremeThreshold) * dtSec * 1.4, 0, 100);
        if (this.crackMeter >= 100) {
          this.triggerPenalty('burst');
        }
      } else {
        this.crackMeter = Math.max(0, this.crackMeter - cfg.decayRate * 0.6 * dtSec);
      }
      this.emitTelemetry(now);
      return;
    }

    // 2. RED_LOCK: Rolling RMS vs calibrated deadzone
    const excess = rms - deadzone;
    if (excess > 0) {
      this.crackMeter = clamp(this.crackMeter + excess * cfg.fillRate * dtSec, 0, 100);
    } else {
      // Complete stillness smoothly decays crackMeter downward
      this.crackMeter = Math.max(0, this.crackMeter - cfg.decayRate * dtSec);
    }

    // Massive continuous burst over 250ms (> ~4x deadzone)
    if (rms > Math.max(deadzone * cfg.burstMultiplier, 3.0)) {
      if (this.burstSince === null) {
        this.burstSince = now;
      } else if (now - this.burstSince >= 250) {
        this.crackMeter = 100;
        this.triggerPenalty('burst');
        return;
      }
    } else {
      this.burstSince = null;
    }

    // 3. Anti-Slow-Walk Sneak Detector (1.5–2.5 Hz => 400–667ms intervals)
    const sneakSlope = mag - this.prevMagForSneak;
    const isSneakPeak =
      this.prevSlopeForSneak > 0 &&
      sneakSlope <= 0 &&
      this.prevMagForSneak > Math.max(this.calibration.baselineMean + this.calibration.baselineStd * 1.5, 0.28);

    if (isSneakPeak && now - this.lastSneakPeakAt >= 320) {
      this.lastSneakPeakAt = now;
      this.sneakPeaks.push(now);
      const sneakCutoff = now - 1500;
      this.sneakPeaks = this.sneakPeaks.filter((t) => t >= sneakCutoff);

      if (this.sneakPeaks.length >= 3) {
        // Evaluate average interval for 1.5-2.5 Hz rhythmic band
        const intervals: number[] = [];
        for (let i = 1; i < this.sneakPeaks.length; i++) {
          intervals.push(this.sneakPeaks[i] - this.sneakPeaks[i - 1]);
        }
        const avgInterval = intervals.reduce((s, v) => s + v, 0) / intervals.length;
        if (avgInterval >= 380 && avgInterval <= 720) {
          this.sneakDetectedUntil = now + 700;
        }
      }
    }
    this.prevMagForSneak = mag;
    this.prevSlopeForSneak = sneakSlope;

    if (now < this.sneakDetectedUntil) {
      this.crackMeter = clamp(this.crackMeter + cfg.sneakRate * dtSec, 0, 100);
      if (now - this.lastSneakTickEmitAt >= 420) {
        this.lastSneakTickEmitAt = now;
        this.callbacks.onSneakTick?.();
      }
      if (this.crackMeter >= 100) {
        this.triggerPenalty('sneak');
        return;
      }
    }

    // 4. Anti-Table / Put-Down Check (tremor variance < 0.015 continuously)
    if (this.varBuffer.length >= 6 && variance < 0.015) {
      if (this.lowVarSince === null) {
        this.lowVarSince = now;
      }
      const flatMs = now - this.lowVarSince;
      this.tableWarning = flatMs > 1500;
      this.tablePenaltyActive = flatMs > 2500;
      if (this.tablePenaltyActive) {
        this.crackMeter = clamp(this.crackMeter + 18 * dtSec, 0, 100);
        if (this.crackMeter >= 100) {
          this.triggerPenalty('table');
          return;
        }
      }
    } else {
      this.lowVarSince = null;
      this.tableWarning = false;
      this.tablePenaltyActive = false;
    }

    // 5. Crazy Red Command Pose validation (lenient ±35° tolerance, after GRACE+SETTLE+1.0s)
    if (this.poseCheckActive && this.poseCommand) {
      const ok = this.validatePose(this.poseCommand);
      this.poseValid = ok;
      if (!ok) {
        if (this.poseBadSince === null) {
          this.poseBadSince = now;
        } else if (now - this.poseBadSince > 250) {
          this.crackMeter = clamp(this.crackMeter + 26 * dtSec, 0, 100);
          if (this.crackMeter >= 100) {
            this.triggerPenalty('pose');
            return;
          }
        }
      } else {
        this.poseBadSince = null;
      }
    } else {
      this.poseValid = true;
      this.poseBadSince = null;
    }

    if (this.crackMeter >= 100) {
      this.triggerPenalty('crack');
      return;
    }

    this.emitTelemetry(now);
  }

  private decayWhenIdle(now: number): void {
    const dtSec = clamp((now - this.lastSampleAt) / 1000, 0.02, 0.25);
    this.lastSampleAt = now;
    const cfg = DIFFICULTY_PRESETS[this.difficulty];
    if (this.phase !== 'RED_LOCK' || this.penaltyLocked || this.safeFinishFreeze) {
      this.crackMeter = Math.max(0, this.crackMeter - cfg.decayRate * dtSec);
    } else {
      this.crackMeter = Math.max(0, this.crackMeter - cfg.decayRate * 0.65 * dtSec);
    }
  }

  private validatePose(cmd: PoseCommand): boolean {
    if (this.beta === null || this.gamma === null) {
      // Gracefully pass if device has no orientation sensor (desktop / restricted browser)
      return true;
    }
    const tolerance = 35;
    switch (cmd) {
      case 'overhead':
        // Phone held up vertically or angled above head (beta around 60..145 or inverted)
        return Math.abs(Math.abs(this.beta) - 90) <= tolerance + 15;
      case 'horizontal':
        // Phone held flat/landscape horizontally (|gamma| > 55 or |beta| < 35)
        return Math.abs(this.gamma) >= 90 - tolerance || Math.abs(this.beta) <= tolerance;
      case 'tilt_left':
        // Tilted distinctly to the left (gamma negative)
        return this.gamma <= -15;
      default:
        return true;
    }
  }

  private triggerPenalty(reason: 'crack' | 'burst' | 'sneak' | 'table' | 'pose'): void {
    this.penaltyLocked = true;
    this.crackMeter = 100;
    this.burstSince = null;
    this.emitTelemetry(performance.now());
    this.callbacks.onCrackPenalty?.(reason);
  }

  // ---- Desktop Test Simulation Helpers ----

  public simulateStep(): number {
    const now = performance.now();
    const tel = this.stepDetector.addSimulatedStep(now);
    this.callbacks.onStepChange?.(tel.steps, tel.cadenceHz, tel.fakeShakeDetected);
    this.emitTelemetry(now);
    return tel.steps;
  }

  public simulateShakeBurst(): void {
    const now = performance.now();
    for (let i = 0; i < 6; i++) {
      this.processMagnitudeSample(4.6 + Math.random() * 1.4, now + i * 22);
    }
  }

  public simulateSneakWave(): void {
    const now = performance.now();
    this.sneakDetectedUntil = now + 1200;
    for (let i = 0; i < 4; i++) {
      this.processMagnitudeSample(0.95 + (i % 2) * 0.25, now + i * 20);
    }
    this.callbacks.onSneakTick?.();
    this.emitTelemetry(now);
  }

  public getSnapshot(now = performance.now()): SensorTelemetry {
    const cfg = DIFFICULTY_PRESETS[this.difficulty];
    return {
      rawX: Number(this.lastRaw.x.toFixed(2)),
      rawY: Number(this.lastRaw.y.toFixed(2)),
      rawZ: Number(this.lastRaw.z.toFixed(2)),
      linX: Number(this.lastLin.x.toFixed(2)),
      linY: Number(this.lastLin.y.toFixed(2)),
      linZ: Number(this.lastLin.z.toFixed(2)),
      magnitude: Number(this.lastMag.toFixed(2)),
      rms: Number(this.lastRms.toFixed(2)),
      deadzone: Number((this.calibration.baselineMean + cfg.k * this.calibration.baselineStd).toFixed(2)),
      crackMeter: Number(this.crackMeter.toFixed(1)),
      variance: Number(this.lastVariance.toFixed(4)),
      tableWarning: this.tableWarning,
      tablePenaltyActive: this.tablePenaltyActive,
      sneakDetected: now < this.sneakDetectedUntil,
      vibrationBlocked: isVibrationBlocked(now),
      vibrationBlockMsLeft: getVibrationBlockMsLeft(now),
      usingGravityFilter: this.usingGravityFilter,
      beta: this.beta !== null ? Math.round(this.beta) : null,
      gamma: this.gamma !== null ? Math.round(this.gamma) : null,
      poseValid: this.poseValid,
      poseCheckActive: this.poseCheckActive,
      baselineMean: Number(this.calibration.baselineMean.toFixed(3)),
      baselineStd: Number(this.calibration.baselineStd.toFixed(3)),
      sensorActive: this.sensorActive,
    };
  }

  private emitTelemetry(now: number): void {
    if (now - this.lastUiEmitAt < 50) return;
    this.lastUiEmitAt = now;
    this.callbacks.onTelemetry?.(this.getSnapshot(now));
  }
}

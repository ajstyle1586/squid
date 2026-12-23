import type { StepTelemetry } from '../types/game';

/**
 * Cadence-validated step counter designed for ~18m court runs.
 * - Accepts rhythmic peaks within 1.5–4.5 Hz (minimum refractory spacing 220ms).
 * - Uses dynamic peak-valley hysteresis above baseline noise.
 * - Rejects chaotic >5 Hz wrist shaking (flags fakeShakeDetected).
 */
export class StepDetector {
  private steps = 0;
  private peakTimestamps: number[] = [];
  private fastPeakTimestamps: number[] = [];
  private lastPeakAt = 0;
  private lastValidStepAt = 0;
  private armedForPeak = true;
  private smoothedMag = 0;
  private prevSmoothed = 0;
  private prevSlope = 0;
  private peakValleyLow = 0;
  private fakeShakeUntil = 0;

  reset(): void {
    this.steps = 0;
    this.peakTimestamps = [];
    this.fastPeakTimestamps = [];
    this.lastPeakAt = 0;
    this.lastValidStepAt = 0;
    this.armedForPeak = true;
    this.smoothedMag = 0;
    this.prevSmoothed = 0;
    this.prevSlope = 0;
    this.peakValleyLow = 0;
    this.fakeShakeUntil = 0;
  }

  setSteps(count: number): void {
    this.steps = Math.max(0, Math.floor(count));
  }

  applyPenalty(subtractSteps: number): number {
    this.steps = Math.max(0, this.steps - Math.max(0, Math.floor(subtractSteps)));
    return this.steps;
  }

  addSimulatedStep(nowMs = performance.now()): StepTelemetry {
    this.steps += 1;
    this.lastValidStepAt = nowMs;
    this.peakTimestamps.push(nowMs);
    this.prune(nowMs);
    return this.getTelemetry(nowMs);
  }

  /**
   * Process one filtered linear acceleration magnitude sample.
   * Only increments step count when `countingEnabled` is true (e.g., GREEN phase).
   */
  processSample(
    linMag: number,
    baselineMean: number,
    baselineStd: number,
    countingEnabled: boolean,
    nowMs = performance.now()
  ): StepTelemetry {
    // Low-pass smooth to suppress sensor jitter
    this.prevSmoothed = this.smoothedMag;
    this.smoothedMag = this.smoothedMag * 0.55 + linMag * 0.45;
    const slope = this.smoothedMag - this.prevSmoothed;

    const peakThreshold = Math.max(1.35, baselineMean + baselineStd * 4.5 + 0.85);
    const valleyThreshold = Math.max(0.55, baselineMean + baselineStd * 1.8 + 0.25);

    if (this.smoothedMag < valleyThreshold) {
      this.armedForPeak = true;
      this.peakValleyLow = Math.min(this.peakValleyLow, this.smoothedMag);
    }

    // Detect local peak crossing threshold with hysteresis
    const isLocalPeak = this.prevSlope > 0 && slope <= 0;
    const hasProminence = this.prevSmoothed - this.peakValleyLow >= 0.7;

    if (
      countingEnabled &&
      this.armedForPeak &&
      isLocalPeak &&
      this.prevSmoothed >= peakThreshold &&
      hasProminence
    ) {
      const dt = nowMs - this.lastPeakAt;
      this.lastPeakAt = nowMs;
      this.armedForPeak = false;
      this.peakValleyLow = this.prevSmoothed;

      // Track high-frequency spikes (>5 Hz => dt < 200ms)
      if (dt > 0 && dt < 200) {
        this.fastPeakTimestamps.push(nowMs);
      }

      // Check for sustained chaotic wrist shaking (>5 Hz bursts)
      this.prune(nowMs);
      if (this.fastPeakTimestamps.length >= 3) {
        this.fakeShakeUntil = nowMs + 1400;
      }

      // Valid walking/sprinting cadence: refractory >= 220ms (~4.5 Hz max)
      if (dt >= 220 && nowMs >= this.fakeShakeUntil) {
        this.steps += 1;
        this.lastValidStepAt = nowMs;
        this.peakTimestamps.push(nowMs);
      } else if (dt < 220 && dt > 0) {
        // Too rapid — reject step as fake wrist shake
        this.fakeShakeUntil = Math.max(this.fakeShakeUntil, nowMs + 900);
      }
    }

    this.prevSlope = slope;
    this.prune(nowMs);
    return this.getTelemetry(nowMs);
  }

  private prune(nowMs: number): void {
    const cutoff = nowMs - 2000;
    this.peakTimestamps = this.peakTimestamps.filter((t) => t >= cutoff);
    const fastCutoff = nowMs - 1100;
    this.fastPeakTimestamps = this.fastPeakTimestamps.filter((t) => t >= fastCutoff);
  }

  getTelemetry(nowMs = performance.now()): StepTelemetry {
    this.prune(nowMs);
    let cadenceHz = 0;
    if (this.peakTimestamps.length >= 2) {
      const spanMs =
        this.peakTimestamps[this.peakTimestamps.length - 1] - this.peakTimestamps[0];
      if (spanMs > 120) {
        cadenceHz = ((this.peakTimestamps.length - 1) * 1000) / spanMs;
      }
    }
    return {
      steps: this.steps,
      cadenceHz: Number(cadenceHz.toFixed(2)),
      fakeShakeDetected: nowMs < this.fakeShakeUntil,
      lastStepAt: this.lastValidStepAt,
    };
  }
}

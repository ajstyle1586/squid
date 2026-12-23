import type { Language, SabotageSound } from '../types/game';
import { LANGUAGE_META } from './i18n';

/**
 * 100% procedural Web Audio API synthesizer + optional speechSynthesis wrapper.
 * Zero external MP3 files so playback is instant, lag-free, and works offline.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private greenIntervalId: number | null = null;
  private greenStep = 0;
  private greenBpm = 128;
  private musicMuted = false;
  private sfxMuted = false;
  private heartbeatIntervalId: number | null = null;
  private lastCrackTickAt = 0;
  private isPlayingGreen = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.72;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      // Play soft confirmation chime so players verify phone volume is up
      this.playConfirmChime();
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.sfxMuted = muted;
    if (muted) {
      this.stopGreenMusic();
      this.stopHeartbeat();
    }
  }

  playConfirmChime(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.3);
    });
  }

  playCountdownTick(isGo: boolean): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGo ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.14);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(isGo ? 0.3 : 0.22, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.42 : 0.19));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.44 : 0.22));
  }

  startGreenMusic(speedMultiplier = 1): void {
    if (this.musicMuted) return;
    if (this.isPlayingGreen) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopHeartbeat();
    this.isPlayingGreen = true;
    this.greenStep = 0;
    this.greenBpm = Math.min(168, Math.round(126 * speedMultiplier));

    const tickMs = Math.round((60 / this.greenBpm / 2) * 1000);
    const scale = [220, 261.63, 329.63, 392.0, 440, 392.0, 329.63, 293.66];

    const playBeat = () => {
      if (!this.isPlayingGreen || this.musicMuted) return;
      const c = this.ensureContext();
      if (!c || !this.masterGain) return;
      const now = c.currentTime;
      const step = this.greenStep % 8;

      // Punchy kick on even steps
      if (step % 2 === 0) {
        const kick = c.createOscillator();
        const kGain = c.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(135, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kGain.gain.setValueAtTime(0.32, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kGain);
        kGain.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.15);
      }

      // Bright arpeggio synth pulse
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = step % 4 === 0 ? 'square' : 'triangle';
      const freq = scale[step] * (this.greenStep >= 16 ? 1.12 : 1);
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);

      this.greenStep += 1;
    };

    playBeat();
    this.greenIntervalId = window.setInterval(playBeat, tickMs);
  }

  stopGreenMusic(): void {
    this.isPlayingGreen = false;
    if (this.greenIntervalId !== null) {
      window.clearInterval(this.greenIntervalId);
      this.greenIntervalId = null;
    }
  }

  /**
   * Heart-Attack Fake-Out tape-stop drop (~400ms), then slams back into GREEN music.
   */
  playTapeStopFakeOut(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.34);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playGraceStopCut(): void {
    this.stopGreenMusic();
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Sharp downward vinyl halt cue
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.2);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playRedLockCue(): void {
    this.stopGreenMusic();
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Deep ominous lock tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(196, now);
    osc.frequency.setValueAtTime(146.83, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  updateTensionHeartbeat(crackMeter: number, isRedLock: boolean): void {
    if (!isRedLock || crackMeter < 35 || this.sfxMuted) {
      this.stopHeartbeat();
      return;
    }
    const nowMs = performance.now();
    const tickSpacing = crackMeter > 75 ? 180 : crackMeter > 55 ? 290 : 420;
    if (nowMs - this.lastCrackTickAt >= tickSpacing) {
      this.lastCrackTickAt = nowMs;
      this.playCrackTick(crackMeter / 100);
    }

    if (this.heartbeatIntervalId === null) {
      this.heartbeatIntervalId = window.setInterval(() => {
        this.playHeartbeatThump();
      }, 620);
    }
  }

  private playHeartbeatThump(): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 78 : 66, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.12);
      gain.gain.setValueAtTime(idx === 0 ? 0.28 : 0.2, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  stopHeartbeat(): void {
    if (this.heartbeatIntervalId !== null) {
      window.clearInterval(this.heartbeatIntervalId);
      this.heartbeatIntervalId = null;
    }
  }

  playCrackTick(intensity = 0.5): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 1800 + Math.random() * 1400;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.045);
    gain.gain.setValueAtTime(0.08 + intensity * 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playShatterBuzzer(): void {
    this.stopGreenMusic();
    this.stopHeartbeat();
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Harsh dual-detuned buzzer
    [130, 138].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.72, now + 0.55);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.62);
    });

    // High glass shatter noise burst
    const bufLen = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  playFinishFanfare(): void {
    this.stopGreenMusic();
    this.stopHeartbeat();
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.24, now + i * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.58);
    });
  }

  /**
   * Ghost Horn Sabotage sounds (audio ONLY — zero forced vibration to keep sensors fair).
   */
  playSabotageSound(sound: SabotageSound): void {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (sound === 'airhorn') {
      [440, 554.37, 659.25].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.setValueAtTime(freq * 1.02, now + 0.12);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.setValueAtTime(0.16, now + 0.72);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.95);
      });
    } else if (sound === 'goat') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.linearRampToValueAtTime(290, now + 0.75);
      lfo.frequency.setValueAtTime(22, now);
      lfoGain.gain.setValueAtTime(38, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.28, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain);
      lfo.start(now);
      osc.start(now);
      lfo.stop(now + 0.86);
      osc.stop(now + 0.86);
    } else if (sound === 'rooster') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
      osc.frequency.setValueAtTime(980, now + 0.25);
      osc.frequency.exponentialRampToValueAtTime(1420, now + 0.55);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.88);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.95);
    } else {
      // Spooky cackling laugh
      [0, 0.18, 0.36, 0.54].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(620 - i * 55, now + offset);
        osc.frequency.exponentialRampToValueAtTime(280 - i * 25, now + offset + 0.14);
        gain.gain.setValueAtTime(0.26, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      });
    }
  }

  speakCue(text: string, lang: Language): void {
    if (this.sfxMuted) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = LANGUAGE_META[lang].speechLang;
      utter.rate = 1.25;
      utter.pitch = 1.05;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {
      // Graceful fallback — Web Audio cues already play
    }
  }

  cleanup(): void {
    this.stopGreenMusic();
    this.stopHeartbeat();
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }
}

export const audioSynth = new AudioSynth();

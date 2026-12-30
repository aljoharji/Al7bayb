import { soundEngine } from '../../lib/sound';

class ThirtySecondsSoundEngine {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (soundEngine.isMuted() || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Metallic boxing/game-show start bell */
  public playStartBell(): void {
    this.tone(880, 0.35, 'triangle', 0.18, 0);
    this.tone(1320, 0.4, 'sine', 0.14, 0.01);
    this.tone(1760, 0.45, 'sine', 0.08, 0.02);
  }

  /** Punchy counter tap for +1 */
  public playCountTap(reachedTarget = false): void {
    if (reachedTarget) {
      this.tone(660, 0.1, 'triangle', 0.15, 0);
      this.tone(990, 0.18, 'sine', 0.15, 0.06);
    } else {
      this.tone(580, 0.07, 'triangle', 0.12, 0, 740);
    }
  }

  /** Countdown tick in last 10s (and double/sharper tick in last 5s) */
  public playTick(urgent: boolean): void {
    if (urgent) {
      this.tone(1040, 0.055, 'square', 0.09, 0, 880);
      this.tone(1040, 0.05, 'square', 0.06, 0.22, 880);
    } else {
      this.tone(760, 0.045, 'sine', 0.08, 0, 620);
    }
  }

  /** Celebratory win fanfare */
  public playSuccess(): void {
    this.tone(523.25, 0.15, 'triangle', 0.15, 0);
    this.tone(659.25, 0.15, 'triangle', 0.15, 0.1);
    this.tone(783.99, 0.18, 'triangle', 0.16, 0.2);
    this.tone(1046.5, 0.36, 'sine', 0.18, 0.32);
  }

  /** Clear game-show failure buzzer */
  public playFail(): void {
    this.tone(220, 0.22, 'sawtooth', 0.13, 0, 150);
    this.tone(165, 0.38, 'sawtooth', 0.14, 0.18, 110);
  }
}

export const thirtySecondsSound = new ThirtySecondsSoundEngine();

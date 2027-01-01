import { soundEngine } from '../../lib/sound';

class ThreeInFiveSoundEngine {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (soundEngine.isMuted()) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    delay = 0,
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playStart(): void {
    this.playTone(523.25, 0.09, 'triangle', 0.16, 0);
    this.playTone(783.99, 0.14, 'triangle', 0.18, 0.07);
  }

  playTick(urgent: boolean): void {
    if (urgent) {
      this.playTone(1046.5, 0.055, 'triangle', 0.13, 0);
    } else {
      this.playTone(740, 0.045, 'sine', 0.09, 0);
    }
  }

  playBuzzer(): void {
    this.playTone(220, 0.18, 'sawtooth', 0.14, 0);
    this.playTone(164.81, 0.32, 'sawtooth', 0.15, 0.12);
  }

  playSurvive(): void {
    this.playTone(587.33, 0.1, 'triangle', 0.15, 0);
    this.playTone(783.99, 0.11, 'triangle', 0.16, 0.07);
    this.playTone(1046.5, 0.2, 'sine', 0.18, 0.14);
  }

  playEliminate(): void {
    this.playTone(261.63, 0.14, 'sawtooth', 0.12, 0);
    this.playTone(196, 0.18, 'sawtooth', 0.13, 0.1);
    this.playTone(130.81, 0.28, 'triangle', 0.15, 0.2);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.16, idx * 0.095);
    });
  }
}

export const threeInFiveSound = new ThreeInFiveSoundEngine();

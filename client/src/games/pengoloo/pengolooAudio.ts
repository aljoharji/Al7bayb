import { soundEngine } from '../../lib/sound';

class PengolooAudio {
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
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playDiceRoll(): void {
    this.tone(420, 320, 0.055, 'triangle', 0.11, 0);
    this.tone(520, 380, 0.055, 'triangle', 0.11, 0.065);
    this.tone(620, 480, 0.07, 'triangle', 0.12, 0.13);
  }

  public playPenguinLift(): void {
    // Light upward pop
    this.tone(380, 660, 0.09, 'sine', 0.12, 0);
  }

  public playMatchSuccess(): void {
    this.tone(523.25, 523.25, 0.14, 'sine', 0.13, 0);
    this.tone(659.25, 659.25, 0.2, 'sine', 0.14, 0.09);
  }

  public playDoubleMatch(): void {
    this.tone(523.25, 523.25, 0.12, 'triangle', 0.13, 0);
    this.tone(659.25, 659.25, 0.12, 'triangle', 0.13, 0.09);
    this.tone(783.99, 783.99, 0.14, 'triangle', 0.14, 0.18);
    this.tone(1046.5, 1046.5, 0.26, 'sine', 0.15, 0.27);
  }

  public playMismatch(): void {
    this.tone(310, 220, 0.14, 'sine', 0.1, 0);
    this.tone(240, 165, 0.18, 'sine', 0.09, 0.1);
  }

  public playSteal(): void {
    this.tone(440, 740, 0.12, 'triangle', 0.13, 0);
    this.tone(880, 987.77, 0.18, 'sine', 0.13, 0.1);
  }

  public playWin(): void {
    soundEngine.play('win');
  }
}

export const pengolooAudio = new PengolooAudio();

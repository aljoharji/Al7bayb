import { soundEngine } from '../../lib/sound';

class KhammenSoundEngine {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (soundEngine.isMuted()) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
    delay = 0
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCorrect(): void {
    this.playTone(587.33, 0.1, 'triangle', 0.16, 0);
    this.playTone(880, 0.16, 'sine', 0.18, 0.06);
  }

  playDuplicate(): void {
    this.playTone(349.23, 0.09, 'sawtooth', 0.09, 0);
    this.playTone(293.66, 0.13, 'sawtooth', 0.09, 0.09);
  }

  playWrong(): void {
    this.playTone(200, 0.11, 'triangle', 0.11, 0);
    this.playTone(150, 0.14, 'triangle', 0.09, 0.07);
  }

  playTick(): void {
    this.playTone(760, 0.045, 'sine', 0.07, 0);
  }

  playRound3Hype(): void {
    // Fast energetic synth arpeggio for the decisive 4x round
    const notes = [440, 554.37, 659.25, 880, 659.25, 880, 1108.73, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.12, 'triangle', 0.14, idx * 0.075);
    });
  }

  playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.25, 'triangle', 0.16, idx * 0.1);
    });
  }
}

export const khammenSound = new KhammenSoundEngine();

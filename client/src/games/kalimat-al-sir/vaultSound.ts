import { soundEngine } from '../../lib/sound';

class VaultSoundEngine {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (soundEngine.isMuted()) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delay = 0,
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Mechanical vault dial clicks followed by deep unlock thud */
  playVaultDial() {
    for (let i = 0; i < 6; i++) {
      this.playTone(900 + (i % 3) * 140, 0.04, 'triangle', 0.08, i * 0.08);
    }
    this.playTone(130, 0.32, 'sine', 0.18, 0.52);
    this.playTone(392, 0.25, 'triangle', 0.12, 0.56);
  }

  /** Joyful ascending chime when a sub-word is uncovered */
  playSubReveal() {
    this.playTone(523.25, 0.14, 'triangle', 0.14, 0);
    this.playTone(659.25, 0.16, 'triangle', 0.15, 0.09);
    this.playTone(783.99, 0.24, 'sine', 0.16, 0.18);
  }

  /** Grand celebratory fanfare when the Mother Word is cracked */
  playMotherWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.35, 'triangle', 0.15, idx * 0.09);
    });
    this.playTone(1046.5, 0.6, 'sine', 0.18, 0.4);
  }

  /** Gentle low double-tap on wrong guess */
  playStrike() {
    this.playTone(220, 0.14, 'sawtooth', 0.07, 0);
    this.playTone(175, 0.2, 'sawtooth', 0.07, 0.12);
  }
}

export const vaultSound = new VaultSoundEngine();

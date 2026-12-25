import { loadSoundMuted, saveSoundMuted } from './storage';

type SoundEffect = 'marble' | 'card' | 'eat' | 'burn' | 'safe' | 'win' | 'reaction';

class CalmSoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = loadSoundMuted();

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    saveSoundMuted(muted);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.72), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(effect: SoundEffect): void {
    if (this.muted) return;
    switch (effect) {
      case 'marble':
        // Warm wooden marble clack
        this.playTone(540, 0.065, 'triangle', 0.14);
        this.playTone(280, 0.08, 'sine', 0.1, 0.015);
        break;
      case 'card':
        // Soft card flick
        this.playTone(720, 0.045, 'sine', 0.07);
        break;
      case 'eat':
        // Crisp double wood knock
        this.playTone(420, 0.09, 'triangle', 0.16);
        this.playTone(220, 0.14, 'triangle', 0.16, 0.07);
        break;
      case 'burn':
        // Soft descending muted tone
        this.playTone(300, 0.16, 'sine', 0.11);
        this.playTone(190, 0.18, 'sine', 0.09, 0.08);
        break;
      case 'safe':
        // Warm chime
        this.playTone(523.25, 0.16, 'sine', 0.12);
        this.playTone(659.25, 0.22, 'sine', 0.12, 0.09);
        break;
      case 'win':
        // Gentle celebratory arpeggio
        this.playTone(440, 0.18, 'triangle', 0.13, 0);
        this.playTone(554.37, 0.18, 'triangle', 0.13, 0.12);
        this.playTone(659.25, 0.24, 'triangle', 0.14, 0.24);
        this.playTone(880, 0.36, 'sine', 0.14, 0.38);
        break;
      case 'reaction':
        this.playTone(600, 0.07, 'sine', 0.07);
        break;
    }
  }
}

export const soundEngine = new CalmSoundEngine();

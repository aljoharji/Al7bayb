import type { FamilyFeudSoundCue } from '@al7bayb/shared';
import { soundEngine } from '../../lib/sound';

class FamilyFeudSoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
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

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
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
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playApplause(duration = 1.2): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Modulated noise to sound like crowd applause
      const env = Math.sin((Math.PI * i) / bufferSize);
      const clapPulse = 0.65 + 0.35 * Math.sin(i * 0.018);
      data[i] = (Math.random() * 2 - 1) * env * clapPulse;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playTick(): void {
    this.playTone(980, 0.045, 'triangle', 0.08, 0, 620);
  }

  public playCue(cue: FamilyFeudSoundCue): void {
    if (soundEngine.isMuted()) return;
    switch (cue) {
      case 'buzz':
        this.playTone(620, 0.14, 'triangle', 0.2, 0, 740);
        this.playTone(880, 0.18, 'sine', 0.18, 0.05);
        break;
      case 'correct':
        // Classic bright TV game show ding-ding!
        this.playTone(784, 0.18, 'sine', 0.22, 0);
        this.playTone(1046.5, 0.32, 'sine', 0.24, 0.08);
        this.playTone(1567.98, 0.28, 'triangle', 0.12, 0.12);
        break;
      case 'strike':
        // Sharp classic wrong-answer buzzer
        this.playTone(145, 0.22, 'sawtooth', 0.18, 0, 120);
        this.playTone(115, 0.35, 'sawtooth', 0.2, 0.16, 95);
        break;
      case 'round_win':
      case 'steal_win':
        this.playTone(523.25, 0.16, 'triangle', 0.18, 0);
        this.playTone(659.25, 0.16, 'triangle', 0.18, 0.1);
        this.playTone(783.99, 0.18, 'triangle', 0.2, 0.2);
        this.playTone(1046.5, 0.42, 'sine', 0.22, 0.3);
        this.playApplause(1.25);
        break;
      case 'steal_fail':
        this.playTone(340, 0.2, 'sawtooth', 0.14, 0, 290);
        this.playTone(260, 0.32, 'sawtooth', 0.14, 0.18, 175);
        break;
      case 'match_win':
        this.playTone(523.25, 0.15, 'triangle', 0.2, 0);
        this.playTone(659.25, 0.15, 'triangle', 0.2, 0.12);
        this.playTone(783.99, 0.15, 'triangle', 0.2, 0.24);
        this.playTone(1046.5, 0.25, 'triangle', 0.22, 0.36);
        this.playTone(1318.5, 0.45, 'sine', 0.22, 0.5);
        this.playApplause(1.6);
        break;
    }
  }
}

export const feudSound = new FamilyFeudSoundEngine();

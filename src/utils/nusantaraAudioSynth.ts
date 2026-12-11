import type { SonificationSlice } from '../engine/sonificationEngine';

/**
 * Lightweight procedural Web Audio synthesizer inspired by Nusantara gamelan/marimba resonance.
 * Safely degrades to a no-op in headless/unsupported browsers without throwing errors.
 */
export class NusantaraAudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterVolume = 0.55;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx && this.ctx.state !== 'closed') {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public setVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }

  public playSlice(slice: SonificationSlice, durationSec = 0.42) {
    if (this.muted || this.masterVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const peakGain = this.masterVolume * slice.velocity * 0.26;

      // Primary warm tone (triangle oscillator through gentle lowpass)
      const oscMain = ctx.createOscillator();
      const gainMain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(slice.frequencyHz, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400 + slice.velocity * 1600, now);

      gainMain.gain.setValueAtTime(0.0001, now);
      gainMain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), now + 0.018);
      gainMain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      oscMain.connect(filter);
      filter.connect(gainMain);
      gainMain.connect(ctx.destination);

      oscMain.start(now);
      oscMain.stop(now + durationSec + 0.03);

      // Harmonic overtone (metallic resonance scales with extractive paradox index)
      const oscHarm = ctx.createOscillator();
      const gainHarm = ctx.createGain();
      oscHarm.type = 'sine';
      oscHarm.frequency.setValueAtTime(slice.harmonyHz, now);
      oscHarm.detune.setValueAtTime(slice.detuneCents, now);

      const harmPeak = peakGain * (0.14 + (slice.paradoxIndex / 100) * 0.28);
      gainHarm.gain.setValueAtTime(0.0001, now);
      gainHarm.gain.exponentialRampToValueAtTime(Math.max(0.001, harmPeak), now + 0.025);
      gainHarm.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.85);

      oscHarm.connect(gainHarm);
      gainHarm.connect(ctx.destination);

      oscHarm.start(now);
      oscHarm.stop(now + durationSec);
    } catch {
      // Ignore audio scheduling errors in restricted browser contexts
    }
  }

  public dispose() {
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

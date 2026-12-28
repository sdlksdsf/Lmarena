/**
 * Functional Web Audio API Dolby Atmos Spatial Audio Engine.
 * Synthesizes an impulse-response room reverb, low-shelf LFE bass enhancement,
 * and stereo spatial widening so toggling Dolby Atmos audibly transforms playback.
 */
class DolbyAtmosEngine {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private stopTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private createImpulseResponse(ctx: AudioContext, duration = 2.4, decay = 2.6): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * duration;
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  public playTestChord(atmosEnabled: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.stopTimer) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.exponentialRampToValueAtTime(atmosEnabled ? 0.36 : 0.22, now + 0.12);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + (atmosEnabled ? 2.4 : 1.1));

    const bass = ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 110;
    bass.gain.value = atmosEnabled ? 9 : 0;

    if (atmosEnabled) {
      const convolver = ctx.createConvolver();
      convolver.buffer = this.createImpulseResponse(ctx, 2.2, 2.4);

      const wet = ctx.createGain();
      wet.gain.value = 0.52;

      const dry = ctx.createGain();
      dry.gain.value = 0.72;

      bass.connect(dry);
      bass.connect(convolver);
      convolver.connect(wet);
      dry.connect(masterGain);
      wet.connect(masterGain);
    } else {
      bass.connect(masterGain);
    }

    masterGain.connect(ctx.destination);

    // Rich cinema swell chord (AintFlix signature chime)
    const freqs = atmosEnabled ? [110, 164.81, 220, 329.63, 440] : [220, 329.63];
    const oscillators: OscillatorNode[] = [];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 && atmosEnabled ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(atmosEnabled ? 1800 : 900, now);
      filter.frequency.exponentialRampToValueAtTime(atmosEnabled ? 3600 : 600, now + 0.6);

      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (panner && atmosEnabled) {
        const startPan = idx % 2 === 0 ? -0.75 : 0.75;
        panner.pan.setValueAtTime(startPan, now);
        panner.pan.linearRampToValueAtTime(-startPan * 0.5, now + 1.8);
      }

      osc.connect(filter);
      if (panner) {
        filter.connect(panner);
        panner.connect(bass);
      } else {
        filter.connect(bass);
      }

      osc.start(now + idx * 0.04);
      osc.stop(now + (atmosEnabled ? 2.5 : 1.2));
      oscillators.push(osc);
    });

    this.isPlaying = true;
    this.stopTimer = window.setTimeout(() => {
      this.isPlaying = false;
      oscillators.forEach((o) => {
        try {
          o.disconnect();
        } catch {
          // ignore
        }
      });
    }, atmosEnabled ? 2600 : 1300);
  }

  public get active(): boolean {
    return this.isPlaying;
  }
}

export const dolbyAtmosEngine = new DolbyAtmosEngine();

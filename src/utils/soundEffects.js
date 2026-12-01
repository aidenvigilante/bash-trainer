// Audio Synthesizer Effect (No external sound files needed!)
class SoundEffects {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.longNoiseBuffer = null;
    this.muted = false;
  }

  init() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 0.04);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (this.ctx && !this.longNoiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.longNoiseBuffer = buffer;
    }
  }

  async unlockAudio() {
    this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    return this.ctx.state === 'running';
  }

  isAudioRunning() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  playKeypress(key = '') {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const isLargeKey = key === 'Enter' || key === ' ' || key === 'Backspace';
      const pitch = 0.92 + Math.random() * 0.16;

      // Keycap body ("thock")
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      const duration = isLargeKey ? 0.06 : 0.045;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((isLargeKey ? 190 : 260) * pitch, now);
      osc.frequency.exponentialRampToValueAtTime((isLargeKey ? 75 : 95) * pitch, now + duration);

      oscGain.gain.setValueAtTime(isLargeKey ? 0.28 : 0.22, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.005);

      // Crisp mechanical switch click (bandpass-filtered noise burst)
      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        const filter = this.ctx.createBiquadFilter();
        const noiseGain = this.ctx.createGain();

        noise.buffer = this.noiseBuffer;
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime((isLargeKey ? 1800 : 2600) * pitch, now);
        filter.Q.setValueAtTime(1.6, now);

        noiseGain.gain.setValueAtTime(isLargeKey ? 0.42 : 0.35, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        noise.start(now);
        noise.stop(now + 0.03);
      }
    } catch {}
  }

  playSuccess() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 (Major Victory chord)
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.11, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.25);
      });
    } catch {}
  }

  playError() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(80, now + 0.15);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {}
  }

  // Neon cryo-stasis freeze sweep + crystalline frost sparkles
  playNeonIceFreeze() {
    if (this.muted) return false;
    try {
      this.init();
      if (!this.ctx || this.ctx.state !== 'running') return false;
      const now = this.ctx.currentTime;

      // 1. Cyber cryo-stasis sweep
      const sweep = this.ctx.createOscillator();
      const shimmer = this.ctx.createOscillator();
      const sweepGain = this.ctx.createGain();
      sweep.type = 'sine';
      shimmer.type = 'triangle';
      sweep.frequency.setValueAtTime(1950, now);
      sweep.frequency.exponentialRampToValueAtTime(340, now + 0.55);
      shimmer.frequency.setValueAtTime(3400, now);
      shimmer.frequency.exponentialRampToValueAtTime(980, now + 0.6);

      sweepGain.gain.setValueAtTime(0.001, now);
      sweepGain.gain.linearRampToValueAtTime(0.11, now + 0.05);
      sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      sweep.connect(sweepGain);
      shimmer.connect(sweepGain);
      sweepGain.connect(this.ctx.destination);
      sweep.start(now);
      shimmer.start(now);
      sweep.stop(now + 0.68);
      shimmer.stop(now + 0.68);

      // 2. High-tech frost breeze + cryo static bursts
      if (this.longNoiseBuffer) {
        const wind = this.ctx.createBufferSource();
        wind.buffer = this.longNoiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.exponentialRampToValueAtTime(4800, now + 0.35);
        bp.frequency.exponentialRampToValueAtTime(1600, now + 1.0);
        bp.Q.setValueAtTime(2.6, now);

        const windGain = this.ctx.createGain();
        windGain.gain.setValueAtTime(0.001, now);
        windGain.gain.linearRampToValueAtTime(0.22, now + 0.12);
        windGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

        wind.connect(bp);
        bp.connect(windGain);
        windGain.connect(this.ctx.destination);
        wind.start(now);
        wind.stop(now + 1.1);

        [0.03, 0.1, 0.19, 0.3, 0.45, 0.62].forEach((off, idx) => {
          const tick = this.ctx.createBufferSource();
          tick.buffer = this.longNoiseBuffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(3200 + idx * 480, now + off);
          filter.Q.setValueAtTime(5.0, now + off);

          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.22 - idx * 0.02, now + off);
          g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.035);

          tick.connect(filter);
          filter.connect(g);
          g.connect(this.ctx.destination);
          tick.start(now + off, Math.random() * 0.4, 0.04);
        });
      }

      // 3. Cryo seal sub-lock
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now + 0.04);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.36);
      subGain.gain.setValueAtTime(0.24, now + 0.04);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sub.connect(subGain);
      subGain.connect(this.ctx.destination);
      sub.start(now + 0.04);
      sub.stop(now + 0.4);

      return true;
    } catch {
      return false;
    }
  }

  // Sharp neon crystal crack fracture before full shatter
  playNeonIceCrack(intensity = 0.85) {
    if (this.muted) return false;
    try {
      this.init();
      if (!this.ctx || this.ctx.state !== 'running') return false;
      const now = this.ctx.currentTime;

      if (this.longNoiseBuffer) {
        [0, 0.02].forEach((offset, i) => {
          const src = this.ctx.createBufferSource();
          src.buffer = this.longNoiseBuffer;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(i === 0 ? 2700 + Math.random() * 700 : 5100 + Math.random() * 900, now + offset);
          bp.Q.setValueAtTime(3.8, now + offset);

          const g = this.ctx.createGain();
          g.gain.setValueAtTime((i === 0 ? 0.36 : 0.24) * intensity, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

          src.connect(bp);
          bp.connect(g);
          g.connect(this.ctx.destination);
          src.start(now + offset, Math.random() * 0.4, 0.07);
        });
      }

      // Bright crystalline neon fracture ping
      const ping = this.ctx.createOscillator();
      const pingGain = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(2400 + Math.random() * 1400, now);
      ping.frequency.exponentialRampToValueAtTime(950, now + 0.06);
      pingGain.gain.setValueAtTime(0.11 * intensity, now);
      pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      ping.connect(pingGain);
      pingGain.connect(this.ctx.destination);
      ping.start(now);
      ping.stop(now + 0.075);

      return true;
    } catch {
      return false;
    }
  }

  // Full neon cyber-ice explosion & crystalline shard cascade
  playNeonIceShatter() {
    if (this.muted) return false;
    try {
      this.init();
      if (!this.ctx || this.ctx.state !== 'running') return false;
      const now = this.ctx.currentTime;

      // 1. Deep neon sub impact
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(155, now);
      thud.frequency.exponentialRampToValueAtTime(30, now + 0.26);
      thudGain.gain.setValueAtTime(0.42, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      thud.connect(thudGain);
      thudGain.connect(this.ctx.destination);
      thud.start(now);
      thud.stop(now + 0.3);

      // 2. Cryo-synth resonance discharge
      const zap = this.ctx.createOscillator();
      const zapGain = this.ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(860, now);
      zap.frequency.exponentialRampToValueAtTime(190, now + 0.16);
      const zapLp = this.ctx.createBiquadFilter();
      zapLp.type = 'lowpass';
      zapLp.frequency.setValueAtTime(2400, now);
      zapGain.gain.setValueAtTime(0.09, now);
      zapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      zap.connect(zapLp);
      zapLp.connect(zapGain);
      zapGain.connect(this.ctx.destination);
      zap.start(now);
      zap.stop(now + 0.18);

      // 3. Layered crisp glass/ice shatter noise
      if (this.longNoiseBuffer) {
        const crunch = this.ctx.createBufferSource();
        crunch.buffer = this.longNoiseBuffer;
        const crunchFilter = this.ctx.createBiquadFilter();
        crunchFilter.type = 'bandpass';
        crunchFilter.frequency.setValueAtTime(880, now);
        crunchFilter.Q.setValueAtTime(0.9, now);
        const crunchGain = this.ctx.createGain();
        crunchGain.gain.setValueAtTime(0.42, now);
        crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        crunch.connect(crunchFilter);
        crunchFilter.connect(crunchGain);
        crunchGain.connect(this.ctx.destination);
        crunch.start(now, 0, 0.36);

        const burst = this.ctx.createBufferSource();
        burst.buffer = this.longNoiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2100, now);
        const burstGain = this.ctx.createGain();
        burstGain.gain.setValueAtTime(0.38, now);
        burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        burst.connect(hp);
        hp.connect(burstGain);
        burstGain.connect(this.ctx.destination);
        burst.start(now, 0.1, 0.42);
      }

      // 4. Sparkling neon crystal shard cascade
      for (let i = 0; i < 15; i++) {
        const delay = 0.01 + i * 0.035 + Math.random() * 0.03;
        const baseFreq = 2200 + Math.random() * 4800;
        const decay = 0.05 + Math.random() * 0.08;
        const vol = Math.max(0.025, 0.13 - i * 0.007);

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(baseFreq, now + delay);
        osc2.frequency.setValueAtTime(baseFreq * 1.52, now + delay);

        g.gain.setValueAtTime(vol, now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + decay);

        osc1.connect(g);
        osc2.connect(g);
        g.connect(this.ctx.destination);

        osc1.start(now + delay);
        osc2.start(now + delay);
        osc1.stop(now + delay + decay + 0.01);
        osc2.stop(now + delay + decay + 0.01);
      }

      return true;
    } catch {
      return false;
    }
  }
}

export const sound = new SoundEffects();

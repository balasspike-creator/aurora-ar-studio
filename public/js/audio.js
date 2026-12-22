// Sintetizador leve de feedback háptico/sonoro Web Audio (sem ficheiros MP3 externos).

class SpatialAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.08, type = 'sine', gainPeak = 0.05, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPlace() {
    this.tone(330, 0.22, 'triangle', 0.045, 660);
    setTimeout(() => this.tone(495, 0.20, 'sine', 0.032, 990), 65);
    setTimeout(() => this.tone(740, 0.26, 'sine', 0.025, 1110), 130);
  }

  toggleAmbience(active) {
    if (!active) {
      if (this.ambienceGain && this.ctx) {
        this.ambienceGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.4);
      }
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.ambienceOscA) {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.value = 65.41; // Dó2 suave
      oscB.frequency.value = 98.0;  // Sol2 quinta pura
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      gain.gain.value = 0.0001;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      oscA.start();
      oscB.start();
      this.ambienceOscA = oscA;
      this.ambienceOscB = oscB;
      this.ambienceGain = gain;
    }
    this.ambienceGain.gain.cancelScheduledValues(ctx.currentTime);
    this.ambienceGain.gain.setValueAtTime(Math.max(0.0001, this.ambienceGain.gain.value), ctx.currentTime);
    this.ambienceGain.gain.exponentialRampToValueAtTime(0.028, ctx.currentTime + 0.7);
  }

  playSelect() {
    this.tone(620, 0.06, 'sine', 0.035, 840);
  }

  playTourStep() {
    this.tone(392, 0.18, 'sine', 0.03, 523.25);
    setTimeout(() => this.tone(587.33, 0.24, 'triangle', 0.025, 783.99), 80);
  }

  playMeasure() {
    this.tone(880, 0.055, 'sine', 0.04, 1180);
  }

  playDelete() {
    this.tone(280, 0.11, 'sawtooth', 0.03, 120);
  }

  playShutter() {
    this.tone(1100, 0.04, 'triangle', 0.045, 520);
    setTimeout(() => this.tone(680, 0.06, 'sine', 0.035, 420), 45);
  }
}

export const spatialAudio = new SpatialAudio();

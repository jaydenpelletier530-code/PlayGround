/* ==========================================================================
   Audio Engine — synthèse procédurale (aucun fichier externe)
   ========================================================================== */

const PENTA = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99, 880.0, 1046.5];

export class AudioEngine {
  constructor() {
    this.supported = typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
    this.ctx = null;
    this.enabled = true;
    this.started = false;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.delay = null;
    this.noiseBuffer = null;
    this.nextNoteTime = 0;
    this.step = 0;
    this.schedulerId = null;
    this.padNodes = [];
    this.musicStarted = false;
  }

  init() {
    if (!this.supported || this.ctx) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.62 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.22;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.24;
      this.musicBus.connect(this.master);

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.62;
      this.sfxBus.connect(this.master);

      // Delay doux pour les arpèges.
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = 0.42;
      const fb = ctx.createGain();
      fb.gain.value = 0.28;
      const wet = ctx.createGain();
      wet.gain.value = 0.36;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      this.musicBus.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(wet);
      wet.connect(this.master);
      this.delay = delay;

      // Bruit blanc réutilisable.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      this.startAmbient();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      this.started = true;
    } catch {
      this.ctx = null;
    }
  }

  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.enabled ? 0.62 : 0, t, 0.08);
      if (this.enabled && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
  }

  startAmbient() {
    if (!this.ctx || this.musicStarted) return;
    this.musicStarted = true;
    const ctx = this.ctx;

    // Nappe grave : quinte de ré, légèrement désaccordée.
    const baseFreqs = [73.42, 110.0, 146.83, 220.0];
    baseFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i % 2 === 0 ? 1 : -1) * (4 + i * 2);
      const gain = ctx.createGain();
      gain.gain.value = i < 2 ? 0.2 : 0.07;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.4;

      // LFO lent sur le volume pour donner de la respiration.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045 + i * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = gain.gain.value * 0.42;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicBus);
      osc.start();
      lfo.start();
      this.padNodes.push({ osc, gain, lfo });
    });

    // Souffle du vent.
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 420;
    nf.Q.value = 0.5;
    const ng = ctx.createGain();
    ng.gain.value = 0.055;
    const nlfo = ctx.createOscillator();
    nlfo.frequency.value = 0.06;
    const nlfoGain = ctx.createGain();
    nlfoGain.gain.value = 0.03;
    nlfo.connect(nlfoGain);
    nlfoGain.connect(ng.gain);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.master);
    noise.start();
    nlfo.start();

    // Séquenceur d'arpèges pentatoniques.
    this.nextNoteTime = ctx.currentTime + 0.6;
    this.step = 0;
    this.schedulerId = window.setInterval(() => this.schedule(), 180);
  }

  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const stepDur = 0.46;
    while (this.nextNoteTime < ctx.currentTime + 0.7) {
      if (this.step % 8 !== 7 && Math.random() < 0.72) {
        const idx = Math.floor(Math.random() * PENTA.length);
        this.pluck(PENTA[idx], this.nextNoteTime, 0.085 + Math.random() * 0.035, 1.2);
        if (Math.random() < 0.24) this.pluck(PENTA[Math.min(PENTA.length - 1, idx + 2)], this.nextNoteTime + stepDur * 0.5, 0.045, 0.9);
      }
      if (this.step % 16 === 0) this.pluck(146.83, this.nextNoteTime, 0.09, 2.2, 'sine');
      this.nextNoteTime += stepDur;
      this.step += 1;
    }
  }

  pluck(freq, when, gainValue, duration, type = 'triangle') {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2400;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gainValue, when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicBus);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  /* ------------------------------------------------------------------------
     Effets sonores
     ------------------------------------------------------------------------ */

  tone({ freq = 440, freqEnd = null, type = 'sine', when = 0, duration = 0.2, gain = 0.15, attack = 0.008, bus = null, curve = 'exp' }) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    else g.gain.linearRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(bus || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
  }

  noise({ when = 0, duration = 0.25, gain = 0.15, type = 'bandpass', freq = 900, freqEnd = null, q = 0.8 }) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    if (freqEnd !== null) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(t0, Math.random() * 1.2);
    src.stop(t0 + duration + 0.05);
  }

  click() {
    if (!this.ctx) return;
    this.tone({ freq: 620, freqEnd: 880, type: 'triangle', duration: 0.09, gain: 0.09 });
  }

  orb(combo = 1, rare = false) {
    if (!this.ctx) return;
    const step = Math.min(9, Math.max(0, combo - 1));
    const f = 500 + step * 42;
    this.tone({ freq: f, freqEnd: f * 1.5, type: 'sine', duration: 0.16, gain: 0.14 });
    this.tone({ freq: f * 1.5, type: 'triangle', when: 0.055, duration: 0.2, gain: 0.08 });
    if (rare) {
      this.tone({ freq: f * 2.25, type: 'sine', when: 0.09, duration: 0.32, gain: 0.09 });
      this.tone({ freq: f * 3, type: 'sine', when: 0.15, duration: 0.36, gain: 0.055 });
    }
  }

  meat(big = false) {
    if (!this.ctx) return;
    this.tone({ freq: big ? 230 : 300, freqEnd: big ? 480 : 420, type: 'sine', duration: 0.12, gain: 0.13 });
    this.tone({ freq: big ? 690 : 590, type: 'triangle', when: 0.05, duration: 0.15, gain: 0.06 });
    this.noise({ duration: 0.08, gain: 0.04, type: 'lowpass', freq: 900 });
  }

  dash() {
    if (!this.ctx) return;
    this.noise({ duration: 0.38, gain: 0.16, type: 'bandpass', freq: 420, freqEnd: 1700, q: 0.7 });
    this.tone({ freq: 150, freqEnd: 62, type: 'sine', duration: 0.36, gain: 0.18 });
  }

  bite(critical = false) {
    if (!this.ctx) return;
    this.tone({ freq: critical ? 190 : 150, freqEnd: 62, type: 'triangle', duration: 0.16, gain: critical ? 0.3 : 0.22 });
    this.noise({ duration: 0.1, gain: 0.13, type: 'bandpass', freq: critical ? 1700 : 1200, q: 0.9 });
    if (critical) this.tone({ freq: 980, freqEnd: 1480, type: 'sine', duration: 0.14, gain: 0.09 });
  }

  kill(tier = 1) {
    if (!this.ctx) return;
    const boost = 1 + tier * 0.05;
    this.tone({ freq: 105, freqEnd: 38, type: 'sine', duration: 0.65, gain: 0.42 * boost });
    this.noise({ duration: 0.55, gain: 0.2, type: 'lowpass', freq: 1400, freqEnd: 180 });
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', when: 0.08 + i * 0.075, duration: 0.36, gain: 0.11 });
      this.tone({ freq: f * 2, type: 'sine', when: 0.1 + i * 0.075, duration: 0.28, gain: 0.045 });
    });
  }

  hurt() {
    if (!this.ctx) return;
    this.tone({ freq: 200, freqEnd: 82, type: 'sawtooth', duration: 0.24, gain: 0.14 });
    this.tone({ freq: 96, freqEnd: 50, type: 'sine', duration: 0.3, gain: 0.22 });
    this.noise({ duration: 0.16, gain: 0.12, type: 'bandpass', freq: 700, q: 0.6 });
  }

  victory() {
    if (!this.ctx) return;
    const chord = [146.83, 220, 293.66, 369.99, 440, 587.33];
    chord.forEach((f) => this.tone({ freq: f, type: 'triangle', duration: 2.2, gain: 0.05, attack: 0.25, bus: this.master }));
    [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', when: 0.1 + i * 0.13, duration: 0.7, gain: 0.12 });
      this.tone({ freq: f * 2, type: 'sine', when: 0.1 + i * 0.13, duration: 0.5, gain: 0.05 });
    });
    this.tone({ freq: 146.83, type: 'sine', duration: 2.4, gain: 0.2, attack: 0.05 });
  }

  defeat() {
    if (!this.ctx) return;
    [293.66, 246.94, 196, 146.83].forEach((f, i) => {
      this.tone({ freq: f, freqEnd: f * 0.94, type: 'triangle', when: i * 0.22, duration: 0.85, gain: 0.13 });
    });
    this.tone({ freq: 73.42, freqEnd: 42, type: 'sine', duration: 1.6, gain: 0.24 });
    this.noise({ duration: 1.2, gain: 0.08, type: 'lowpass', freq: 500, freqEnd: 120 });
  }
}

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.engine = null;
    this.siren = null;
    this.noiseBuffer = null;
    this.started = false;
  }

  init() {
    if (this.ctx) { this.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.62 : 0;
      this.master.connect(this.ctx.destination);
      // white noise buffer
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
      this.startAmbient();
      this.started = true;
    } catch (e) {
      console.warn('Audio unavailable', e);
      this.ctx = null;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(muted) {
    this.enabled = !muted;
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? 0.62 : 0, this.ctx.currentTime, 0.05);
  }

  startAmbient() {
    const ctx = this.ctx;
    // low city rumble
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0.055;
    src.connect(lp); lp.connect(g); g.connect(this.master);
    src.start();
    // soft airy layer
    const src2 = ctx.createBufferSource();
    src2.buffer = this.noiseBuffer; src2.loop = true; src2.playbackRate.value = 1.7;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.3;
    const g2 = ctx.createGain(); g2.gain.value = 0.012;
    src2.connect(bp); bp.connect(g2); g2.connect(this.master);
    src2.start();
  }

  tone(freq, dur, type = 'sine', gain = 0.1, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    try {
      const ctx = this.ctx, t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(this.master);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    } catch (e) { /* ignore */ }
  }

  noise(dur, gain = 0.2, freq = 800, type = 'lowpass', q = 0.8, delay = 0) {
    if (!this.ctx || !this.noiseBuffer) return;
    try {
      const ctx = this.ctx, t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.8 + Math.random() * 0.5;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
      if (type === 'lowpass') f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.35), t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.03);
    } catch (e) { /* ignore */ }
  }

  gunshot() {
    this.noise(0.16, 0.5, 1700, 'bandpass', 0.7);
    this.noise(0.28, 0.25, 520, 'lowpass', 0.6, 0.01);
    this.tone(120, 0.16, 'sawtooth', 0.25, 0, 42);
  }
  dryFire() { this.tone(900, 0.035, 'square', 0.04); }
  reload() { this.tone(340, 0.05, 'square', 0.05); this.tone(520, 0.05, 'square', 0.05, 0.14); this.tone(260, 0.07, 'square', 0.06, 0.3); }
  footstep(run = false) { this.noise(run ? 0.06 : 0.045, run ? 0.075 : 0.045, 420 + Math.random() * 320, 'bandpass', 1.2); }
  crash(intensity = 1) {
    const k = Math.max(0.2, Math.min(1, intensity));
    this.noise(0.28, 0.4 * k, 620, 'lowpass', 0.8);
    this.noise(0.1, 0.22 * k, 2400, 'bandpass', 0.8);
    this.tone(85, 0.2, 'square', 0.2 * k, 0, 42);
  }
  hit() { this.tone(180, 0.08, 'triangle', 0.15, 0, 80); this.noise(0.05, 0.08, 1200, 'bandpass'); }
  blip() { this.tone(920, 0.075, 'square', 0.045); }
  missionComplete() {
    this.tone(523.25, 0.22, 'triangle', 0.11, 0);
    this.tone(659.25, 0.22, 'triangle', 0.11, 0.16);
    this.tone(783.99, 0.26, 'triangle', 0.12, 0.32);
    this.tone(1046.5, 0.55, 'triangle', 0.12, 0.5);
    this.tone(261.6, 0.7, 'sine', 0.08, 0.5);
  }
  missionFailed() {
    this.tone(392, 0.25, 'sawtooth', 0.08, 0); this.tone(329.6, 0.25, 'sawtooth', 0.08, 0.2); this.tone(261.6, 0.6, 'sawtooth', 0.08, 0.4);
  }
  death() {
    this.tone(220, 0.5, 'sawtooth', 0.12, 0, 70); this.tone(110, 0.9, 'sine', 0.16, 0.1, 40);
  }
  uiClick() { this.tone(560, 0.07, 'triangle', 0.09, 0, 420); }
  horn() { this.tone(370, 0.35, 'square', 0.07); this.tone(440, 0.35, 'square', 0.05, 0.01); }
  glassBreak() {
    this.noise(0.24, 0.34, 3400, 'highpass', 0.8);
    this.noise(0.32, 0.2, 1900, 'bandpass', 1.3, 0.015);
    for (let i = 0; i < 6; i++) {
      this.tone(2100 + Math.random() * 2600, 0.08 + Math.random() * 0.1, 'triangle', 0.03 + Math.random() * 0.025, i * 0.022, 1400 + Math.random() * 900);
    }
  }
  doorOpen() {
    this.noise(0.07, 0.11, 1500, 'bandpass', 1.4);
    this.tone(220, 0.08, 'square', 0.035, 0, 150);
    this.tone(130, 0.12, 'triangle', 0.05, 0.05, 95);
  }
  doorClose() {
    this.noise(0.1, 0.2, 240, 'lowpass', 0.8);
    this.tone(92, 0.11, 'triangle', 0.1, 0, 58);
    this.tone(1100, 0.025, 'square', 0.025, 0.01);
  }
  latch(open = true) {
    this.noise(0.055, 0.13, open ? 1700 : 260, open ? 'bandpass' : 'lowpass', 1.2);
    this.tone(open ? 340 : 115, 0.07, 'square', 0.04, 0, open ? 210 : 65);
    if (open) this.tone(180, 0.18, 'sawtooth', 0.018, 0.05, 130);
  }
  phoneKey(digit = '1') {
    const map = {
      '1': [697, 1209], '2': [697, 1336], '3': [697, 1477], '4': [770, 1209], '5': [770, 1336],
      '6': [770, 1477], '7': [852, 1209], '8': [852, 1336], '9': [852, 1477], '*': [941, 1209],
      '0': [941, 1336], '#': [941, 1477],
    };
    const f = map[digit] || map['1'];
    this.tone(f[0], 0.075, 'sine', 0.035);
    this.tone(f[1], 0.075, 'sine', 0.03);
  }

  startEngine() {
    if (!this.ctx || this.engine) return;
    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 55;
      const osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 27;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; lp.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.value = 0.0001;
      osc.connect(lp); osc2.connect(lp); lp.connect(g); g.connect(this.master);
      osc.start(); osc2.start();
      this.engine = { osc, osc2, lp, g };
    } catch (e) { this.engine = null; }
  }

  updateEngine(active, ratio, throttle) {
    if (!this.ctx) return;
    if (active && !this.engine) this.startEngine();
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const r = Math.max(0, Math.min(1.2, ratio));
    this.engine.osc.frequency.setTargetAtTime(48 + r * 150 + Math.abs(throttle) * 16, t, 0.06);
    this.engine.osc2.frequency.setTargetAtTime(24 + r * 74, t, 0.06);
    this.engine.lp.frequency.setTargetAtTime(190 + r * 680 + Math.abs(throttle) * 140, t, 0.08);
    this.engine.g.gain.setTargetAtTime(active ? 0.045 + r * 0.035 + Math.abs(throttle) * 0.02 : 0.0001, t, 0.09);
  }

  updateSiren(active, proximity = 0) {
    if (!this.ctx) return;
    if (active && !this.siren) {
      try {
        const ctx = this.ctx;
        const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 720;
        const g = ctx.createGain(); g.gain.value = 0.0001;
        osc.connect(g); g.connect(this.master); osc.start();
        this.siren = { osc, g };
      } catch (e) { this.siren = null; }
    }
    if (!this.siren) return;
    const t = this.ctx.currentTime;
    const prox = Math.max(0, Math.min(1, proximity));
    const phase = (t * 1.45) % 1;
    const freq = phase < 0.5 ? 690 + phase * 2 * 130 : 820 - (phase - 0.5) * 2 * 130;
    this.siren.osc.frequency.setTargetAtTime(freq, t, 0.02);
    this.siren.g.gain.setTargetAtTime(active ? 0.012 + prox * 0.04 : 0.0001, t, 0.12);
  }
}

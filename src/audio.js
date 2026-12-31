// Fully synthesised soundscape: no audio files. Gentle generative music plus
// compact WebAudio effects for blocks, creatures, combat and the portal.
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null; this.muted = false; this.ready = false; this.night = false;
    this.nextPluck = 0; this.nextPad = 0; this.padIndex = 0; this.masterVol = 0.72;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.masterVol; this.master.connect(c.destination);
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 5; comp.connect(this.master);
      this.music = c.createGain(); this.music.gain.value = 0.9; this.music.connect(comp);
      this.sfx = c.createGain(); this.sfx.gain.value = 0.95; this.sfx.connect(comp);
      // 1s of white noise, reused by percussion and effects
      const len = Math.floor(c.sampleRate * 1.0);
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ready = true;
      const now = c.currentTime;
      this.nextPluck = now + 1.2; this.nextPad = now + 0.15;
    } catch { this.ctx = null; }
  }
  setMuted(m) { this.muted = !!m; if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, this.ctx.currentTime, 0.08); }
  setNight(n) { this.night = !!n; }

  update() {
    if (!this.ctx || !this.ready) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    if (this.nextPad < now - 1) this.nextPad = now + 0.1;
    if (this.nextPluck < now - 1) this.nextPluck = now + 0.4;
    let guard = 0;
    while (this.nextPad < now + 0.6 && guard++ < 4) { this.schedulePad(this.nextPad); this.nextPad += 8.5; this.padIndex++; }
    guard = 0;
    while (this.nextPluck < now + 0.25 && guard++ < 6) {
      this.schedulePluck(this.nextPluck);
      this.nextPluck += (this.night ? 1.7 : 1.25) + Math.random() * (this.night ? 1.7 : 1.1);
    }
  }

  schedulePad(at) {
    const c = this.ctx;
    const dayChords = [[50, 57, 66], [47, 54, 62], [43, 50, 59], [45, 52, 61]];
    const nightChords = [[45, 52, 60], [41, 48, 57], [38, 45, 53], [40, 47, 55]];
    const chords = this.night ? nightChords : dayChords;
    const chord = chords[this.padIndex % chords.length];
    const dur = 9.2;
    for (let i = 0; i < chord.length; i++) {
      const f = midi(chord[i] - 12 + (i === 2 ? 0 : 0));
      const osc = c.createOscillator(); osc.type = i === 2 ? 'sine' : 'triangle';
      osc.frequency.value = f; osc.detune.value = (i - 1) * 4;
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = this.night ? 520 : 760; flt.Q.value = 0.4;
      const g = c.createGain();
      const vol = i === 2 ? 0.022 : 0.038;
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 2.2); g.gain.setValueAtTime(vol, at + dur - 2.6); g.gain.linearRampToValueAtTime(0.0001, at + dur);
      osc.connect(flt); flt.connect(g); g.connect(this.music);
      osc.start(at); osc.stop(at + dur + 0.1);
    }
  }
  schedulePluck(at) {
    const c = this.ctx;
    const dayScale = [62, 64, 66, 69, 71, 74, 76, 78, 81];
    const nightScale = [57, 60, 62, 64, 67, 69, 72, 76];
    const scale = this.night ? nightScale : dayScale;
    // stepwise or small leaps for a calm melody
    if (this._note === undefined) this._note = Math.floor(scale.length * 0.4);
    this._note = Math.max(0, Math.min(scale.length - 1, this._note + Math.floor(Math.random() * 5) - 2));
    const n = scale[this._note];
    const osc = c.createOscillator(); osc.type = 'triangle'; osc.frequency.value = midi(n);
    const osc2 = c.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = midi(n + 12); osc2.detune.value = 4;
    const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = this.night ? 1100 : 1700;
    const g = c.createGain(), g2 = c.createGain();
    const dur = this.night ? 1.8 : 1.4, vol = this.night ? 0.038 : 0.05;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g2.gain.setValueAtTime(0.0001, at); g2.gain.linearRampToValueAtTime(vol * 0.3, at + 0.015); g2.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.6);
    osc.connect(flt); flt.connect(g); g.connect(this.music); osc2.connect(g2); g2.connect(this.music);
    osc.start(at); osc.stop(at + dur + 0.05); osc2.start(at); osc2.stop(at + dur + 0.05);
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, to = null, delay = 0, attack = 0.006, filter = 0, q = 0.8, dest = null } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t0 = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; f.Q.value = q; o.connect(f); f.connect(g); }
    else o.connect(g);
    g.connect(dest || this.sfx);
    o.start(t0); o.stop(t0 + dur + 0.04);
  }
  noise(dur, { vol = 0.2, delay = 0, filter = 900, q = 0.8, type = 'lowpass', rate = 1, dest = null } = {}) {
    if (!this.ctx || !this.noiseBuf) return;
    const c = this.ctx, t0 = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = filter; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.04);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    try {
      switch (name) {
        case 'break': this.noise(0.14, { vol: 0.22, filter: 720, type: 'lowpass' }); this.tone(140, 0.1, { to: 70, type: 'triangle', vol: 0.18 }); break;
        case 'place': this.tone(170, 0.09, { to: 90, type: 'triangle', vol: 0.22 }); this.noise(0.05, { vol: 0.1, filter: 1400 }); break;
        case 'hit': this.tone(190, 0.11, { to: 80, type: 'square', vol: 0.14, filter: 900 }); this.noise(0.07, { vol: 0.18, filter: 1800, type: 'bandpass' }); break;
        case 'hurt': this.tone(250, 0.26, { to: 90, type: 'sawtooth', vol: 0.24, filter: 850 }); this.noise(0.12, { vol: 0.12, filter: 500 }); break;
        case 'pickup': this.tone(660, 0.08, { type: 'triangle', vol: 0.15 }); this.tone(990, 0.11, { type: 'triangle', vol: 0.13, delay: 0.06 }); break;
        case 'eat': for (let i = 0; i < 3; i++) this.noise(0.07, { vol: 0.15, filter: 620 + i * 80, delay: i * 0.1 }); break;
        case 'levelup': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.14, delay: i * 0.095 })); break;
        case 'quest': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.15, delay: i * 0.11 })); break;
        case 'talk': this.tone(392, 0.07, { type: 'triangle', vol: 0.07 }); this.tone(523, 0.08, { type: 'triangle', vol: 0.06, delay: 0.065 }); break;
        case 'click': this.tone(620, 0.035, { type: 'square', vol: 0.05, filter: 1500 }); break;
        case 'explode': this.noise(0.8, { vol: 0.62, filter: 360, type: 'lowpass', q: 0.6 }); this.tone(95, 0.65, { to: 30, type: 'sawtooth', vol: 0.36, filter: 300 }); this.noise(0.12, { vol: 0.32, filter: 2600, type: 'highpass' }); break;
        case 'bow': this.tone(880, 0.12, { to: 320, type: 'triangle', vol: 0.11 }); this.noise(0.05, { vol: 0.09, filter: 2600, type: 'bandpass' }); break;
        case 'sheep': this.tone(430, 0.3, { to: 350, type: 'sawtooth', vol: 0.15, filter: 1100 }); this.tone(450, 0.24, { to: 330, type: 'triangle', vol: 0.12, delay: 0.4 }); break;
        case 'cow': this.tone(175, 0.65, { to: 108, type: 'sawtooth', vol: 0.2, filter: 520, attack: 0.08 }); break;
        case 'chicken': for (let i = 0; i < 3; i++) this.tone(880 + i * 70, 0.07, { to: 640, type: 'square', vol: 0.06, delay: i * 0.1, filter: 1800 }); break;
        case 'zombie': this.tone(145, 0.55, { to: 88, type: 'sawtooth', vol: 0.17, filter: 520, attack: 0.1 }); break;
        case 'skeleton': for (let i = 0; i < 4; i++) this.noise(0.04, { vol: 0.1, filter: 1700 + i * 300, type: 'bandpass', delay: i * 0.06 }); break;
        case 'creeper': this.noise(0.55, { vol: 0.12, filter: 2400, type: 'highpass' }); this.tone(1100, 0.5, { to: 2100, type: 'sawtooth', vol: 0.045 }); break;
        case 'splash': this.noise(0.25, { vol: 0.16, filter: 800, type: 'lowpass' }); break;
        case 'portal': [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.6, { type: 'sine', vol: 0.11, delay: i * 0.09 })); break;
        case 'win': [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.7, { type: 'triangle', vol: 0.14, delay: i * 0.13 })); break;
        case 'fall': this.tone(120, 0.16, { to: 50, type: 'triangle', vol: 0.28 }); this.noise(0.12, { vol: 0.2, filter: 420 }); break;
      }
    } catch { /* audio is a nice-to-have */ }
  }
}

// Everything you hear is synthesized on the fly: surf, breeze, gulls, the plane, sand under your hands.
export class Audio {
  constructor() { this.ctx = null; this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.85; this.master.connect(ctx.destination);

    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const loop = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 2); return s; };
    const lfo = (freq, depth, target) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq; g.gain.value = depth; o.connect(g); g.connect(target); o.start(); };

    // rolling surf
    const f1 = ctx.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 620;
    const g1 = ctx.createGain(); g1.gain.value = 0.2;
    loop().connect(f1); f1.connect(g1); g1.connect(this.master);
    lfo(0.11, 0.13, g1.gain); lfo(0.11, 260, f1.frequency);
    // hiss of foam running up the beach
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2200; f2.Q.value = 0.4;
    const g2 = ctx.createGain(); g2.gain.value = 0.035;
    loop().connect(f2); f2.connect(g2); g2.connect(this.master);
    lfo(0.073, 0.03, g2.gain);
    // sand under the hands
    const f3 = ctx.createBiquadFilter(); f3.type = 'bandpass'; f3.frequency.value = 3800; f3.Q.value = 0.7;
    this.sculpt = ctx.createGain(); this.sculpt.gain.value = 0;
    loop().connect(f3); f3.connect(this.sculpt); this.sculpt.connect(this.master);
    // banner plane drone
    const f4 = ctx.createBiquadFilter(); f4.type = 'lowpass'; f4.frequency.value = 380;
    this.plane = ctx.createGain(); this.plane.gain.value = 0;
    for (const fr of [82, 123.5, 164.6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f4); o.start(); }
    const trem = ctx.createGain(); trem.gain.value = 0.6; f4.connect(trem); trem.connect(this.plane); this.plane.connect(this.master);
    lfo(27, 0.35, trem.gain);

    const gullLoop = () => { if (!document.hidden) this.gull(); this._gt = setTimeout(gullLoop, 7000 + Math.random() * 14000); };
    this._gt = setTimeout(gullLoop, 4000);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    return this.muted;
  }
  setSculpt(v) { if (this.ctx) this.sculpt.gain.setTargetAtTime(v * 0.1, this.ctx.currentTime, 0.06); }
  setPlane(v) { if (this.ctx) this.plane.gain.setTargetAtTime(v * v * 0.05, this.ctx.currentTime, 0.3); }

  _burst(freq, q, gain, dur, type = 'bandpass') {
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    return f;
  }
  thump(v = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.26);
    this._burst(1800, 0.6, 0.22 * v, 0.28);
  }
  pop(v = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(520 * v, t); o.frequency.exponentialRampToValueAtTime(880 * v, t + 0.08);
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.18);
  }
  click() { this.pop(1.4); }
  whoosh() {
    if (!this.ctx) return;
    const f = this._burst(500, 0.5, 0.6, 3.6, 'lowpass'), t = this.ctx.currentTime;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2600, t + 1.4); f.frequency.exponentialRampToValueAtTime(500, t + 3.5);
  }
  gull() {
    if (!this.ctx) return;
    const ctx = this.ctx, n = 2 + ((Math.random() * 3) | 0), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master);
    const base = 1500 + Math.random() * 500;
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * 0.3, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 0.8, t); o.frequency.linearRampToValueAtTime(base * 1.25, t + 0.07); o.frequency.linearRampToValueAtTime(base * 0.85, t + 0.24);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = base * 1.4; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.028, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      o.connect(f); f.connect(g); g.connect(pan); o.start(t); o.stop(t + 0.3);
    }
  }
}

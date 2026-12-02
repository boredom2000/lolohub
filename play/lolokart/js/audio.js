// Tiny synthesized sound: engine hum for the player, plus blips for countdown, bumps, boosts, laps.
'use strict';
(function (LK) {
  let ac = null, master = null, eng = null, noiseBuf = null;
  const Sfx = {
    muted: LK.store.get('muted', false),
    unlock() {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      master = ac.createGain();
      master.gain.value = this.muted ? 0 : 0.5;
      master.connect(ac.destination);
    },
    setMuted(m) { this.muted = m; LK.store.set('muted', m); if (master) master.gain.value = m ? 0 : 0.5; },
    tone(freq, dur, type, vol, slide) {
      if (!ac) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(Math.max(0.0011, (vol || 0.2) * this.v), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur, vol, freq) {
      if (!ac) return;
      if (!noiseBuf) {
        const n = ac.sampleRate; noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      const t = ac.currentTime;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noiseBuf; s.loop = true;
      f.type = 'lowpass'; f.frequency.value = freq || 800;
      g.gain.setValueAtTime(Math.max(0.0011, (vol || 0.3) * this.v), t);
      g.gain.linearRampToValueAtTime(0, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    },
    v: 1, // volume scale for the next sounds (far-away karts play quieter: Sfx.near(0.4, () => Sfx.hit()))
    near(v, fn) { const o = this.v; this.v = v; try { fn(); } finally { this.v = o; } },
    later(ms, fn) { const v = this.v; setTimeout(() => this.near(v, fn), ms); },

    // ---- coins, boxes, powers
    coin(n) { const f = 1320 + (n || 0) * 40; this.tone(f, 0.08, 'square', 0.1); this.later(60, () => this.tone(f * 1.5, 0.16, 'square', 0.1)); },
    box() { this.noise(0.18, 0.22, 2500); this.tone(500, 0.2, 'triangle', 0.15, 1400); },
    tick(i) { this.tone(i % 2 ? 1100 : 900, 0.035, 'square', 0.05); },
    item() { this.tone(988, 0.1, 'square', 0.13); this.later(90, () => this.tone(1319, 0.25, 'square', 0.13)); },
    use(power) {
      switch (power) {
        case 'turbo': this.tone(200, 0.7, 'sawtooth', 0.16, 1200); this.noise(0.7, 0.25, 4000); break;
        case 'goo': this.tone(300, 0.25, 'sine', 0.25, 60); this.noise(0.2, 0.2, 400); break;
        case 'boing': [0, 1, 2].forEach((i) => this.later(i * 70, () => this.tone(300 + i * 220, 0.12, 'triangle', 0.18, 900 + i * 300))); break;
        case 'bubble': this.tone(400, 0.4, 'sine', 0.18, 1600); this.later(120, () => this.tone(800, 0.25, 'sine', 0.12, 2000)); break;
        case 'zap': this.noise(0.5, 0.3, 6000); this.tone(1800, 0.45, 'sawtooth', 0.12, 120); break;
        case 'magnet': this.tone(150, 0.6, 'square', 0.1, 600); this.tone(152, 0.6, 'square', 0.1, 606); break;
        case 'ghost': this.tone(600, 0.8, 'sine', 0.14, 300); this.later(150, () => this.tone(450, 0.7, 'sine', 0.1, 900)); break;
        case 'honk': this.tone(233, 0.45, 'square', 0.22); this.tone(294, 0.45, 'square', 0.18); this.noise(0.4, 0.2, 700); break;
        default: this.click();
      }
    },
    hit(kind) {
      if (kind === 'flip') { this.tone(180, 0.35, 'triangle', 0.25, 900); this.noise(0.2, 0.3, 900); }
      else if (kind === 'shrink') { this.tone(1200, 0.5, 'square', 0.12, 2400); this.noise(0.3, 0.25, 7000); }
      else if (kind === 'flat') { this.tone(500, 0.3, 'square', 0.15, 80); this.noise(0.15, 0.3, 300); }
      else { this.tone(700, 0.6, 'triangle', 0.2, 150); this.noise(0.25, 0.25, 1500); } // spin: wheee-ooo
    },
    shield() { this.tone(900, 0.12, 'sine', 0.2, 300); this.noise(0.12, 0.3, 5000); },
    drop(n) { for (let i = 0; i < (n || 1); i++) this.later(i * 70, () => this.tone(1500 - i * 150, 0.1, 'square', 0.08, 900)); },
    poof() { this.noise(0.25, 0.12, 1200); },
    count() { this.tone(440, 0.25, 'square', 0.18); },
    go() { this.tone(880, 0.5, 'square', 0.2); this.tone(1320, 0.5, 'triangle', 0.12); },
    bump(p) { this.noise(0.18, Math.min(0.5, 0.1 + p * 0.03), 500); this.tone(120, 0.15, 'triangle', 0.2, 60); },
    wall() { this.noise(0.12, 0.2, 1200); },
    boost() { this.tone(300, 0.5, 'sawtooth', 0.12, 900); this.noise(0.4, 0.15, 3000); },
    land() { this.noise(0.15, 0.25, 300); },
    lap() { [660, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'square', 0.15), i * 120)); },
    finish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'square', 0.15), i * 140)); },
    respawn() { this.tone(900, 0.4, 'sine', 0.15, 300); },
    click() { this.tone(700, 0.06, 'square', 0.08); },
    engine(speed, max, throttle, on) {
      if (!ac) return;
      if (!eng) {
        const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
        o.type = 'sawtooth'; o2.type = 'square';
        f.type = 'lowpass'; f.frequency.value = 700;
        g.gain.value = 0;
        o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
        o.start(); o2.start();
        eng = { o, o2, g, f };
      }
      const r = Math.min(1.4, Math.abs(speed) / max);
      const t = ac.currentTime;
      eng.o.frequency.setTargetAtTime(55 + r * 120, t, 0.05);
      eng.o2.frequency.setTargetAtTime(27 + r * 60, t, 0.05);
      eng.f.frequency.setTargetAtTime(400 + r * 900 + throttle * 300, t, 0.05);
      eng.g.gain.setTargetAtTime(on ? 0.05 + throttle * 0.05 + r * 0.04 : 0, t, 0.08);
    },
  };
  LK.Sfx = Sfx;
})(window.LK);

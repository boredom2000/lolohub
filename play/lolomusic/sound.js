// Beat Lab sounds: every instrument is synthesized with Web Audio (no sound files, works offline).
// Sound.play(instId, midi, time, duration) schedules one note; hits ignore midi.
'use strict';
const Sound = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, noise = null;
  const pluckCache = new Map();

  function init() {
    if (!ctx) {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      master = ctx.createGain(); master.gain.value = 0.75;
      master.connect(comp); comp.connect(ctx.destination);
      const len = ctx.sampleRate;
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const osc = (type, f, t, stop, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(stop); return o; };
  const filt = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; n.connect(to); return n; };
  const noiseSrc = (t, stop, to) => { const s = ctx.createBufferSource(); s.buffer = noise; s.connect(to); s.start(t, Math.random() * 0.5); s.stop(stop); return s; };
  // percussive envelope: instant attack, exponential fall
  const hit = (node, t, peak, len) => { node.gain.setValueAtTime(peak, t); node.gain.exponentialRampToValueAtTime(0.0008, t + len); };
  // held envelope: attack, settle to a level, release at t + dur
  const hold = (node, t, dur, peak, a, sus, rel) => {
    node.gain.setValueAtTime(0, t);
    node.gain.linearRampToValueAtTime(peak, t + a);
    node.gain.setTargetAtTime(peak * sus, t + a, 0.12);
    node.gain.setTargetAtTime(0, t + Math.max(dur, a + 0.01), rel / 3);
    return t + Math.max(dur, a) + rel + 0.05;
  };
  const vibrato = (o, t, stop, f, depth, delay) => {
    const l = ctx.createOscillator(); l.frequency.value = 5.2;
    const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * depth, t + delay + 0.15);
    l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(stop);
  };

  let pianoWave = null;
  function pluckBuffer(m) {
    if (pluckCache.has(m)) return pluckCache.get(m);
    const sr = ctx.sampleRate, N = Math.max(2, Math.round(sr / hz(m))), len = Math.floor(sr * 1.8);
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
    let prev = 0;
    for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; prev = prev * 0.5 + r * 0.5; ring[i] = prev; }
    const decay = m > 64 ? 0.9985 : 0.997;
    for (let i = 0, p = 0; i < len; i++) {
      const nx = p + 1 === N ? 0 : p + 1, v = ring[p];
      d[i] = v; ring[p] = decay * 0.5 * (v + ring[nx]); p = nx;
    }
    pluckCache.set(m, buf);
    return buf;
  }

  const I = {
    kick(t, m, dur, out) {
      const a = g(0, out); hit(a, t, 1, 0.42);
      const o = osc('sine', 165, t, t + 0.45, a); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      const c = g(0, out); hit(c, t, 0.35, 0.02); osc('square', 900, t, t + 0.03, filt('lowpass', 2000, 0, c));
    },
    snare(t, m, dur, out) {
      const a = g(0, out); hit(a, t, 0.75, 0.2); noiseSrc(t, t + 0.22, filt('highpass', 1300, 0, a));
      const b = g(0, out); hit(b, t, 0.55, 0.12);
      const o = osc('triangle', 200, t, t + 0.13, b); o.frequency.exponentialRampToValueAtTime(150, t + 0.1);
    },
    hat(t, m, dur, out) { const a = g(0, out); hit(a, t, 0.32, 0.055); noiseSrc(t, t + 0.07, filt('highpass', 7500, 0, a)); },
    clap(t, m, dur, out) {
      const a = g(0, out), p = a.gain;
      p.setValueAtTime(0, t);
      for (let i = 0; i < 3; i++) { p.setValueAtTime(0.9, t + i * 0.011); p.exponentialRampToValueAtTime(0.08, t + i * 0.011 + 0.009); }
      p.setValueAtTime(0.8, t + 0.034); p.exponentialRampToValueAtTime(0.001, t + 0.26);
      noiseSrc(t, t + 0.28, filt('bandpass', 1250, 1.2, a));
    },
    cowbell(t, m, dur, out) {
      const a = g(0, out); hit(a, t, 0.45, 0.34);
      const f = filt('bandpass', 850, 2.5, a); osc('square', 545, t, t + 0.36, f); osc('square', 815, t, t + 0.36, f);
    },
    bongo(t, m, dur, out) {
      const f = hz(m), a = g(0, out); hit(a, t, 0.8, 0.28);
      const o = osc('sine', f * 1.5, t, t + 0.3, a); o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    },
    bass(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, dur, 0.55, 0.008, 0.75, 0.09);
      const lp = filt('lowpass', 250, 4, a);
      lp.frequency.setValueAtTime(250, t); lp.frequency.linearRampToValueAtTime(1100, t + 0.02); lp.frequency.setTargetAtTime(380, t + 0.02, 0.1);
      osc('sawtooth', f, t, end, lp); osc('sine', f, t, end, g(0.7, a));
    },
    guitar(t, m, dur, out) {
      const s = ctx.createBufferSource(); s.buffer = pluckBuffer(m);
      const a = g(0, out), stop = t + Math.min(1.7, dur + 0.5);
      a.gain.setValueAtTime(0.75, t); a.gain.setTargetAtTime(0, stop - 0.15, 0.04);
      s.connect(filt('lowpass', 3800, 0, a)); s.start(t); s.stop(stop);
    },
    piano(t, m, dur, out) {
      if (!pianoWave) {
        const re = new Float32Array([0, 1, 0.45, 0.28, 0.14, 0.09, 0.05, 0.03]);
        pianoWave = ctx.createPeriodicWave(re, new Float32Array(re.length));
      }
      const f = hz(m), a = g(0, out), stop = t + Math.min(2.2, dur + 0.35);
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.4, t + 0.005);
      a.gain.setTargetAtTime(0, t + 0.005, 0.55); a.gain.setTargetAtTime(0, t + dur, 0.08);
      const lp = filt('lowpass', 5000, 0, a); lp.frequency.setTargetAtTime(1400, t, 0.4);
      for (const det of [-3, 3]) { const o = osc('sine', f, t, stop, lp); o.setPeriodicWave(pianoWave); o.detune.value = det; }
    },
    bells(t, m, dur, out) {
      const f = hz(m), a = g(0, out), stop = t + 2.2; hit(a, t, 0.32, 2.1);
      const c = osc('sine', f, t, stop, a);
      const mg = g(0); mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 1.2); mg.connect(c.frequency);
      osc('sine', f * 3.5, t, stop, mg);
    },
    marimba(t, m, dur, out) {
      const f = hz(m), a = g(0, out); hit(a, t, 0.6, 0.5);
      osc('sine', f, t, t + 0.55, a);
      const b = g(0, out); hit(b, t, 0.12, 0.08); osc('sine', f * 4, t, t + 0.1, b);
    },
    flute(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, dur, 0.35, 0.06, 0.85, 0.12);
      const o = osc('sine', f, t, end, a); vibrato(o, t, end, f, 0.007, 0.15);
      osc('triangle', f * 2, t, end, g(0.08, a));
      const n = g(0, a); hit(n, t, 0.25, 0.12); noiseSrc(t, t + 0.15, filt('bandpass', f * 2, 3, n));
    },
    strings(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, dur, 0.2, 0.11, 0.85, 0.3);
      const lp = filt('lowpass', 1900, 0.7, a);
      for (const det of [-9, 0, 9]) { const o = osc('sawtooth', f, t, end, lp); o.detune.value = det; vibrato(o, t, end, f, 0.004, 0.2); }
    },
    brass(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, dur, 0.34, 0.03, 0.7, 0.1);
      const lp = filt('lowpass', 400, 1.5, a);
      lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(3200, t + 0.05); lp.frequency.setTargetAtTime(1500, t + 0.05, 0.15);
      osc('sawtooth', f, t, end, lp);
    },
    synth(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, dur, 0.2, 0.01, 0.6, 0.12);
      const lp = filt('lowpass', 3400, 5, a);
      for (const det of [-12, 12]) { const o = osc('sawtooth', f, t, end, lp); o.detune.value = det; }
      osc('square', f / 2, t, end, g(0.4, lp));
    },
    robot(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, Math.min(dur, 0.25), 0.22, 0.005, 0.8, 0.04);
      const o = osc('square', f * 2, t, end, filt('lowpass', 1800, 6, a)); o.frequency.exponentialRampToValueAtTime(f, t + 0.03);
    },
    choir(t, m, dur, out) {
      const f = hz(m), a = g(0, out), end = hold(a, t, dur, 0.9, 0.12, 0.85, 0.25);
      const o = osc('sawtooth', f, t, end, filt('bandpass', 480, 6, a)); vibrato(o, t, end, f, 0.008, 0.1);
      o.connect(filt('bandpass', 1050, 7, g(0.6, a)));
    },
    zap(t, m, dur, out) {
      const f = hz(m), a = g(0, out); hit(a, t, 0.22, 0.22);
      const o = osc('square', f * 4, t, t + 0.24, a); o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
    },
    boing(t, m, dur, out) {
      const f = hz(m), a = g(0, out); hit(a, t, 0.55, 0.45);
      const o = osc('sine', f * 0.5, t, t + 0.48, a);
      o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.07); o.frequency.exponentialRampToValueAtTime(f, t + 0.3);
      vibrato(o, t, t + 0.48, f, 0.05, 0);
    },
    kitty(t, m, dur, out) {
      const f = hz(m), a = g(0, out); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.9, t + 0.05); a.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      const bp = filt('bandpass', 700, 5, a);
      bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1700, t + 0.12); bp.frequency.linearRampToValueAtTime(800, t + 0.4);
      const o = osc('sawtooth', f * 0.9, t, t + 0.44, bp);
      o.frequency.linearRampToValueAtTime(f * 1.1, t + 0.12); o.frequency.linearRampToValueAtTime(f * 0.85, t + 0.4);
    },
  };

  // id, name, emoji, kind (hit = no notes), midi offset from middle C, colour of its hits
  const LIST = [
    { id: 'kick', name: 'BOOM', emoji: '💥', hit: true, color: '#ff3b55' },
    { id: 'snare', name: 'SNARE', emoji: '🥁', hit: true, color: '#ff8a1a' },
    { id: 'hat', name: 'TSS', emoji: '🎩', hit: true, color: '#ffe81a' },
    { id: 'clap', name: 'CLAP', emoji: '👏', hit: true, color: '#ff4fd8' },
    { id: 'cowbell', name: 'COWBELL', emoji: '🐄', hit: true, color: '#c9c9c9' },
    { id: 'bass', name: 'BASS', emoji: '🐋', off: -24 },
    { id: 'guitar', name: 'GUITAR', emoji: '🎸', off: -12 },
    { id: 'piano', name: 'PIANO', emoji: '🎹', off: 0 },
    { id: 'bells', name: 'BELLS', emoji: '🔔', off: 12 },
    { id: 'marimba', name: 'MARIMBA', emoji: '🪵', off: 0 },
    { id: 'flute', name: 'FLUTE', emoji: '🌬️', off: 12 },
    { id: 'strings', name: 'VIOLIN', emoji: '🎻', off: 0 },
    { id: 'brass', name: 'TRUMPET', emoji: '🎺', off: 0 },
    { id: 'synth', name: 'SPACE SYNTH', emoji: '🚀', off: 0 },
    { id: 'choir', name: 'OOH CHOIR', emoji: '🎤', off: 0 },
    { id: 'robot', name: 'ROBOT', emoji: '🤖', off: -12 },
    { id: 'bongo', name: 'BONGO', emoji: '🪘', off: -12 },
    { id: 'boing', name: 'BOING', emoji: '🦘', off: 0 },
    { id: 'zap', name: 'ZAP', emoji: '⚡', off: 0 },
    { id: 'kitty', name: 'KITTY', emoji: '🐱', off: 12 },
  ];
  const BY = Object.fromEntries(LIST.map((x) => [x.id, x]));

  function play(id, midi, t, dur, vol = 1) {
    init();
    const fn = I[id]; if (!fn) return;
    const out = g(vol, master);
    try { fn(t ?? ctx.currentTime + 0.01, midi, dur ?? 0.3, out); } catch (e) { /* a bad note never stops the beat */ }
    // free the voice once it has surely ended
    setTimeout(() => out.disconnect(), Math.max(0, ((t ?? ctx.currentTime) - ctx.currentTime + (dur ?? 0.3) + 2.5) * 1000));
  }

  return { init, play, LIST, BY, now: () => (ctx ? ctx.currentTime : 0) };
})();

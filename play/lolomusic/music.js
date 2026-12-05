// Beat Lab: a loop maker (8 rows × beats grid) and a song maker (drag saved loops onto lanes).
// Everything is kept in localStorage (STORE), so it works on the home server, GitHub Pages and offline.
'use strict';
(() => {
  const STORE = 'lolomusic.v1';
  const SPB = 2;            // grid steps per beat
  const ROWS = 8;
  const MAX_STEPS = 32;     // 16 beats
  const LANES = 5;
  const SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
  const NOTES = [
    { l: 'C', s: 'do', c: '#ff3b55' }, { l: 'D', s: 're', c: '#ff8a1a' }, { l: 'E', s: 'mi', c: '#ffe81a' },
    { l: 'F', s: 'fa', c: '#4ade3a' }, { l: 'G', s: 'sol', c: '#19d3c5' }, { l: 'A', s: 'la', c: '#2f8bff' },
    { l: 'B', s: 'si', c: '#a24cff' }, { l: 'C', s: 'do', c: '#ff4fd8' },
  ];
  const ICONS = ['🎵', '🥁', '🎸', '🎹', '🎺', '🎻', '🎤', '🌈', '⭐', '🚀', '🐱', '🐶', '🦄', '🐉', '🦖', '🍕', '🍦', '🌊', '🔥', '⚡', '👾', '🤖', '🎉', '💎', '🌙', '🌻', '👑', '🍭'];
  const COLORS = ['#ff3b55', '#ff8a1a', '#ffd23f', '#7dff2f', '#19d3c5', '#19f7ff', '#2f8bff', '#a24cff', '#ff2fd6', '#ff8fc4'];
  const DEFAULT_KIT = ['kick', 'snare', 'hat', 'clap', 'bass', 'guitar', 'piano', 'bells'];
  const OCT_NAMES = { '-1': 'LOW', 0: 'MIDDLE', 1: 'HIGH' };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const inst = (id) => Sound.BY[id] || Sound.BY.piano;
  const beatsOf = (L) => L.base * L.bars;
  const stepsOf = (L) => beatsOf(L) * SPB;
  const midiOf = (tr, n) => 60 + SCALE[n] + (inst(tr.inst).off || 0) + 12 * (tr.oct || 0);

  // ---------- data ----------
  function emptyTrack(id) { return { inst: id, oct: 0, mute: false, steps: Array(MAX_STEPS).fill(null) }; }
  function emptyLoop() {
    return { id: null, name: 'My loop', icon: '🎵', color: COLORS[Math.floor(Math.random() * COLORS.length)], base: 4, bars: 2, tracks: DEFAULT_KIT.map(emptyTrack) };
  }
  // pattern helper for the example loops: "x...x..." for hits, "C.E.G..." / digits for notes
  function pat(L, row, str) {
    const tr = L.tracks[row];
    [...str].forEach((ch, i) => {
      if (ch === '.' || ch === ' ') return;
      if (ch === 'x') tr.steps[i] = 1;
      else if (/[0-7]/.test(ch)) tr.steps[i] = +ch;
    });
  }
  function seed() {
    const rock = Object.assign(emptyLoop(), { id: uid(), name: 'Rock Beat', icon: '🥁', color: '#ff3b55', bars: 1 });
    pat(rock, 0, 'x...x.x.'); pat(rock, 1, '..x...x.'); pat(rock, 2, 'xxxxxxxx'); pat(rock, 4, '0..0.4..');
    const tune = Object.assign(emptyLoop(), { id: uid(), name: 'Happy Tune', icon: '🌈', color: '#2f8bff', bars: 2 });
    pat(tune, 6, '0.2.4.2.3.5.4...'); pat(tune, 4, '0...0...3...4...'); pat(tune, 7, '........7.......');
    tune.tracks[7].inst = 'bells';
    const waltz = Object.assign(emptyLoop(), { id: uid(), name: 'Unicorn Waltz', icon: '🦄', color: '#ff2fd6', base: 3, bars: 2 });
    pat(waltz, 0, 'x.....x.....'); pat(waltz, 2, '..x.x...x.x.'); pat(waltz, 4, '0.....4.....');
    waltz.tracks[7].inst = 'marimba'; pat(waltz, 7, '4.5.4.2.1.0.');
    return {
      tempo: 110, pen: 0, songPos: 0,
      loops: [rock, tune, waltz],
      song: { blocks: [
        { id: uid(), loop: rock.id, lane: 0, start: 0, len: 16 },
        { id: uid(), loop: tune.id, lane: 1, start: 8, len: 16 },
      ] },
      draft: Object.assign(emptyLoop(), { name: 'My loop' }),
      dirty: false,
    };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (s && Array.isArray(s.loops) && s.draft && s.song) return s;
    } catch (e) { /* fresh start */ }
    return null;
  }
  const S = load() || seed();
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* full */ } }, 250); };
  const loopById = (id) => S.loops.find((l) => l.id === id);
  const D = () => S.draft;
  function touchDraft() { S.dirty = true; renderLoopId(); save(); }

  // ---------- player ----------
  const P = { on: false, kind: null, step: 0, next: 0, timer: 0, queue: [], loop: null, endStep: 0, previewId: null };
  const stepDur = () => 60 / S.tempo / SPB;

  // how long a note may ring: until the next note on that row (max 4 steps)
  function noteSteps(L, tr, s) {
    const n = stepsOf(L);
    for (let k = 1; k < 4; k++) if (tr.steps[(s + k) % n] != null) return k;
    return 4;
  }
  function playLoopStep(L, s, t, vol = 1) {
    const hits = [];
    L.tracks.forEach((tr, i) => {
      const v = tr.steps[s];
      if (v == null || tr.mute) return;
      const ins = inst(tr.inst);
      Sound.play(tr.inst, ins.hit ? 60 : midiOf(tr, v), t, noteSteps(L, tr, s) * stepDur() * 0.92, vol);
      hits.push(i);
    });
    return hits;
  }
  function songEndBeats() { return S.song.blocks.reduce((m, b) => Math.max(m, b.start + b.len), 0); }

  function schedule() {
    const now = Sound.now();
    while (P.on && P.next < now + 0.12) {
      const t = P.next, st = P.step;
      if (P.kind === 'loop') {
        const L = D(), s = st % stepsOf(L);
        P.queue.push({ t, s, hits: playLoopStep(L, s, t) });
      } else if (P.kind === 'preview') {
        const L = loopById(P.previewId);
        if (!L || st >= stepsOf(L) * 2) { P.endAt = t; P.on = false; break; }
        playLoopStep(L, st % stepsOf(L), t);
        P.queue.push({ t, st });
      } else {
        if (st >= P.endStep) { P.endAt = t; P.on = false; break; }
        for (const b of S.song.blocks) {
          const L = loopById(b.loop);
          if (!L || st < b.start * SPB || st >= (b.start + b.len) * SPB) continue;
          playLoopStep(L, (st - b.start * SPB) % stepsOf(L), t, 0.85);
        }
        P.queue.push({ t, st });
      }
      P.step++; P.next += stepDur();
    }
  }
  function start(kind, opt = {}) {
    stop();
    Sound.init();
    P.kind = kind; P.on = true; P.queue = []; P.endAt = 0; P.previewId = opt.loopId || null;
    P.step = 0;
    if (kind === 'song') {
      const end = songEndBeats();
      if (!end) { flash('Drag a loop into the song first! ⬇'); P.on = false; return; }
      if (S.songPos >= end) S.songPos = 0;
      P.step = S.songPos * SPB; P.endStep = end * SPB;
    }
    P.next = Sound.now() + 0.06;
    P.timer = setInterval(tick, 25);
    tick(); renderPlayBtn(); renderShelf();
  }
  function stop() {
    if (P.timer) clearInterval(P.timer);
    const was = P.kind;
    P.timer = 0; P.on = false; P.kind = null; P.queue = []; P.previewId = null; P.endAt = 0;
    document.querySelectorAll('.cell.now').forEach((c) => c.classList.remove('now'));
    if (was === 'song') placeHead(S.songPos * SPB);
    renderPlayBtn(); renderShelf();
  }
  function tick() {
    schedule();
    if (!P.on && P.endAt && Sound.now() > P.endAt) {
      if (P.kind === 'song') S.songPos = 0;
      stop(); save();
    }
  }
  // visuals follow the audio clock
  function frame() {
    const now = Sound.now();
    while (P.queue.length && P.queue[0].t <= now) {
      const q = P.queue.shift();
      if (P.kind === 'loop' && q.s != null) showStep(q.s, q.hits);
      else if (P.kind === 'song') placeHead(q.st, true);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- top bar ----------
  let mode = 'loop';
  function setMode(m) {
    if (P.on) stop();
    mode = m;
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    $('loopView').hidden = m !== 'loop';
    $('songView').hidden = m !== 'song';
    document.body.dataset.mode = m;
    if (m === 'loop') layoutGrid(); else renderSong();
    renderShelf();
  }
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  function renderPlayBtn() {
    const on = P.on && P.kind === mode;
    $('play').textContent = on ? '■' : '▶';
    $('play').classList.toggle('on', on);
  }
  $('play').addEventListener('click', () => { if (P.on && P.kind === mode) stop(); else start(mode); });
  $('tempo').value = S.tempo;
  const renderTempo = () => { $('tempoVal').textContent = S.tempo; };
  renderTempo();
  $('tempo').addEventListener('input', (e) => { S.tempo = +e.target.value; renderTempo(); save(); });
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || !$('modal').hidden || e.target.tagName === 'INPUT') return;
    e.preventDefault(); $('play').click();
  });

  let flashT = 0;
  function flash(msg) {
    let f = $('flash');
    if (!f) { f = document.createElement('div'); f.id = 'flash'; document.body.appendChild(f); }
    f.innerHTML = msg; f.classList.add('show');
    clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove('show'), 2200);
  }

  // ---------- loop maker ----------
  const grid = $('grid');
  function renderLoopId() {
    const L = D();
    const b = $('loopId');
    b.querySelector('.ic').textContent = L.icon;
    b.querySelector('.nm').textContent = L.name;
    b.style.setProperty('--lc', L.color);
    b.classList.toggle('is-dirty', !!S.dirty);
    document.querySelectorAll('.len [data-base]').forEach((x) => x.classList.toggle('on', +x.dataset.base === L.base));
    document.querySelectorAll('.len [data-bars]').forEach((x) => {
      x.classList.toggle('on', +x.dataset.bars === L.bars);
      x.textContent = x.dataset.bars;
    });
    $('lenInfo').textContent = `= ${beatsOf(L)} beats`;
  }

  function renderGrid() {
    const L = D(), n = stepsOf(L);
    let h = '<div class="ruler-row"><div class="th"></div><div class="cells">';
    for (let s = 0; s < n; s++) {
      const beat = s / SPB, cls = s % (L.base * SPB) === 0 ? ' bar' : '';
      h += `<div class="rc${cls}">${s % SPB === 0 ? (beat % L.base) + 1 : ''}</div>`;
    }
    h += '</div></div>';
    L.tracks.forEach((tr, t) => {
      const ins = inst(tr.inst);
      h += `<div class="trk${tr.mute ? ' muted' : ''}" style="--ic:${ins.color || '#fff'}">
        <div class="th"><button class="inst" data-t="${t}" title="Change the sound"><span class="em">${ins.emoji}</span><small>${esc(ins.name)}${!ins.hit && tr.oct ? (tr.oct > 0 ? ' ⬆' : ' ⬇') : ''}</small></button>
        <button class="mute" data-t="${t}" title="Silence this row">${tr.mute ? '🔇' : '🔊'}</button></div><div class="cells">`;
      for (let s = 0; s < n; s++) {
        const v = tr.steps[s];
        const cls = (s % (L.base * SPB) === 0 ? ' bar' : '') + (s % SPB === 0 ? ' beat' : '') + (v != null ? ' on' : '');
        const style = v == null ? '' : ins.hit ? ` style="--nc:${ins.color}"` : ` style="--nc:${NOTES[v].c}"`;
        const label = v == null ? '' : ins.hit ? ins.emoji : NOTES[v].l;
        h += `<div class="cell${cls}" data-t="${t}" data-s="${s}"${style}>${label}</div>`;
      }
      h += '</div></div>';
    });
    grid.innerHTML = h;
  }
  function layoutGrid() {
    const L = D(), n = stepsOf(L), wrap = $('gridWrap');
    const thW = innerWidth < 600 ? 64 : 92;
    const bars = n / (L.base * SPB);
    const avail = wrap.clientWidth - thW - 14 - bars * 6;
    const cw = Math.max(22, Math.min(64, Math.floor(avail / n)));
    const ch = Math.max(30, Math.min(70, Math.floor((wrap.clientHeight - 26) / ROWS) - 4));
    grid.style.setProperty('--cw', cw + 'px');
    grid.style.setProperty('--ch', ch + 'px');
    grid.style.setProperty('--thw', thW + 'px');
    renderGrid();
  }
  addEventListener('resize', () => { if (mode === 'loop') layoutGrid(); else renderSong(); });

  function updateCell(t, s) {
    const c = grid.querySelector(`.cell[data-t="${t}"][data-s="${s}"]`);
    if (!c) return;
    const tr = D().tracks[t], ins = inst(tr.inst), v = tr.steps[s];
    c.classList.toggle('on', v != null);
    c.style.setProperty('--nc', v == null ? '' : ins.hit ? ins.color : NOTES[v].c);
    c.textContent = v == null ? '' : ins.hit ? ins.emoji : NOTES[v].l;
  }
  function showStep(s, hits) {
    grid.querySelectorAll('.cell.now').forEach((c) => c.classList.remove('now'));
    grid.querySelectorAll(`.cell[data-s="${s}"]`).forEach((c) => {
      c.classList.add('now');
      if (hits.includes(+c.dataset.t)) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
    });
  }

  // paint with a finger: tap = put the note, tap the same note again = take it away, drag = paint the row
  let paint = null;
  grid.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.cell');
    if (!c) return;
    e.preventDefault();
    Sound.init();
    const t = +c.dataset.t, tr = D().tracks[t], ins = inst(tr.inst);
    const val = ins.hit ? 1 : S.pen;
    paint = { t, val, erase: tr.steps[+c.dataset.s] === val, last: -1 };
    focusRow = t;
    paintAt(+c.dataset.s);
  });
  addEventListener('pointermove', (e) => {
    if (!paint) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const c = el && el.closest && el.closest('.cell');
    if (c && +c.dataset.t === paint.t) paintAt(+c.dataset.s);
  });
  const endPaint = () => { if (paint) { paint = null; } };
  addEventListener('pointerup', endPaint);
  addEventListener('pointercancel', endPaint);
  function paintAt(s) {
    if (s === paint.last) return;
    paint.last = s;
    const tr = D().tracks[paint.t];
    const nv = paint.erase ? null : paint.val;
    if (tr.steps[s] === nv) return;
    tr.steps[s] = nv;
    updateCell(paint.t, s);
    if (nv != null && !(P.on && P.kind === 'loop')) Sound.play(tr.inst, midiOf(tr, nv), undefined, 0.3);
    touchDraft();
  }

  grid.addEventListener('click', (e) => {
    const m = e.target.closest('.mute');
    if (m) { const tr = D().tracks[+m.dataset.t]; tr.mute = !tr.mute; renderGrid(); touchDraft(); return; }
    const b = e.target.closest('.inst');
    if (b) openInstPicker(+b.dataset.t);
  });

  // note pens
  let focusRow = 6;
  function renderPens() {
    $('pens').innerHTML = '<span class="lbl">NOTE</span>' + NOTES.map((n, i) =>
      `<button class="pen${S.pen === i ? ' on' : ''}" data-n="${i}" style="--nc:${n.c}"><b>${n.l}</b><small>${n.s}</small></button>`).join('')
      + '<span class="tip">Tap a square to add the note.<br>Tap it again to take it away.</span>';
  }
  $('pens').addEventListener('click', (e) => {
    const b = e.target.closest('.pen');
    if (!b) return;
    S.pen = +b.dataset.n; save(); renderPens();
    let tr = D().tracks[focusRow];
    if (!tr || inst(tr.inst).hit) tr = D().tracks.find((x) => !inst(x.inst).hit) || { inst: 'piano', oct: 0 };
    Sound.play(tr.inst, midiOf(tr, S.pen), undefined, 0.35);
  });

  // length: count in 4 or 3, times 1..4
  function setLength(base, bars) {
    const L = D(), oldN = stepsOf(L);
    L.base = base; L.bars = bars;
    const n = stepsOf(L);
    // growing a loop repeats what is already there (only into empty space)
    if (n > oldN) for (const tr of L.tracks) {
      const tail = tr.steps.slice(oldN, n);
      if (tail.every((v) => v == null)) for (let s = oldN; s < n; s++) tr.steps[s] = tr.steps[s % oldN];
    }
    if (P.on && P.kind === 'loop') P.step = P.step % n;
    touchDraft(); renderLoopId(); layoutGrid();
  }
  document.querySelectorAll('.len [data-base]').forEach((b) => b.addEventListener('click', () => {
    const base = +b.dataset.base;
    if (base === D().base) return;
    // keep about the same length: 4 × 2 = 8 beats → 3 × 3 = 9
    setLength(base, Math.min(4, Math.max(1, Math.round(beatsOf(D()) / base))));
  }));
  document.querySelectorAll('.len [data-bars]').forEach((b) => b.addEventListener('click', () => setLength(D().base, +b.dataset.bars)));

  $('newLoop').addEventListener('click', () => {
    const go = () => { if (P.kind === 'loop') stop(); S.draft = emptyLoop(); S.dirty = false; save(); renderLoopId(); layoutGrid(); };
    if (S.dirty && hasNotes(D())) confirmBox('Start a new loop?', 'Your loop is not saved yet. It will be lost!', '✨ NEW LOOP', go);
    else go();
  });
  const hasNotes = (L) => L.tracks.some((tr) => tr.steps.slice(0, stepsOf(L)).some((v) => v != null));
  $('saveLoop').addEventListener('click', () => openSaveBox());
  $('loopId').addEventListener('click', () => openSaveBox());

  // ---------- modals ----------
  const modal = $('modal');
  function openModal(html, onClick) {
    modal.innerHTML = `<div class="box">${html}</div>`;
    modal.hidden = false;
    modal.onclick = (e) => {
      if (e.target === modal || e.target.closest('[data-close]')) { closeModal(); return; }
      onClick && onClick(e);
    };
  }
  function closeModal() { modal.hidden = true; modal.innerHTML = ''; modal.onclick = null; }
  function confirmBox(title, text, yes, fn) {
    openModal(`<h2>${title}</h2><p>${text}</p><div class="row"><button class="btn" data-close>NO</button><button class="btn hot" data-yes>${yes}</button></div>`,
      (e) => { if (e.target.closest('[data-yes]')) { closeModal(); fn(); } });
  }

  function openInstPicker(t) {
    const tr = D().tracks[t];
    const draw = () => {
      const ins = inst(tr.inst);
      openModal(`<h2>Row ${t + 1}: pick a sound</h2>
        <div class="inst-grid">${Sound.LIST.map((x) => `<button class="ib${x.id === tr.inst ? ' on' : ''}" data-i="${x.id}" style="--ic:${x.color || '#19f7ff'}"><span>${x.emoji}</span><small>${x.name}</small></button>`).join('')}</div>
        ${ins.hit ? '' : `<div class="row oct"><span class="lbl">NOTES</span>${[-1, 0, 1].map((o) => `<button class="btn${(tr.oct || 0) === o ? ' on' : ''}" data-o="${o}">${OCT_NAMES[o]}</button>`).join('')}</div>`}
        <div class="row"><button class="btn" data-clear>🧽 CLEAR THIS ROW</button><button class="btn hot" data-close>✔ OK</button></div>`, (e) => {
        const b = e.target.closest('.ib');
        if (b) {
          const was = inst(tr.inst), now = inst(b.dataset.i);
          tr.inst = b.dataset.i;
          if (was.hit !== now.hit) tr.steps = tr.steps.map((v) => (v == null ? null : now.hit ? 1 : S.pen));
          if (now.hit) tr.oct = 0;
          Sound.play(tr.inst, now.hit ? 60 : midiOf(tr, 4), undefined, 0.4);
          touchDraft(); renderGrid(); draw(); return;
        }
        const o = e.target.closest('[data-o]');
        if (o) { tr.oct = +o.dataset.o; Sound.play(tr.inst, midiOf(tr, 0), undefined, 0.3); touchDraft(); renderGrid(); draw(); return; }
        if (e.target.closest('[data-clear]')) { tr.steps = Array(MAX_STEPS).fill(null); touchDraft(); renderGrid(); closeModal(); }
      });
    };
    draw();
  }

  function openSaveBox() {
    const L = D();
    const exists = L.id && loopById(L.id);
    const pick = { icon: L.icon, color: L.color };
    openModal(`<h2>💾 Save your loop</h2>
      <label class="field">NAME <input id="nameIn" maxlength="16" value="${esc(L.name)}" autocomplete="off"></label>
      <div class="lbl">ICON</div><div class="icons">${ICONS.map((i) => `<button class="ico${i === pick.icon ? ' on' : ''}" data-ic="${i}">${i}</button>`).join('')}</div>
      <div class="lbl">COLOUR</div><div class="colors">${COLORS.map((c) => `<button class="col${c === pick.color ? ' on' : ''}" data-col="${c}" style="background:${c}"></button>`).join('')}</div>
      <div class="row">
        ${exists ? '<button class="btn danger" data-del>🗑️</button>' : ''}
        <button class="btn" data-close>CANCEL</button>
        ${exists ? '<button class="btn" data-copy>📄 SAVE AS NEW</button>' : ''}
        <button class="btn hot" data-save>💾 SAVE</button>
      </div>`, (e) => {
      const ic = e.target.closest('[data-ic]');
      if (ic) { pick.icon = ic.dataset.ic; modal.querySelectorAll('.ico').forEach((x) => x.classList.toggle('on', x === ic)); return; }
      const col = e.target.closest('[data-col]');
      if (col) { pick.color = col.dataset.col; modal.querySelectorAll('.col').forEach((x) => x.classList.toggle('on', x === col)); return; }
      if (e.target.closest('[data-del]')) {
        const used = S.song.blocks.filter((b) => b.loop === L.id).length;
        confirmBox('Throw away this loop?', `<b>${esc(L.name)}</b> will be gone${used ? ` (and taken out of your song ${used} time${used > 1 ? 's' : ''})` : ''}.`, '🗑️ THROW AWAY', () => {
          S.loops = S.loops.filter((x) => x.id !== L.id);
          S.song.blocks = S.song.blocks.filter((b) => b.loop !== L.id);
          L.id = null; S.dirty = true; save(); renderLoopId(); renderShelf();
        });
        return;
      }
      const asNew = e.target.closest('[data-copy]'), doSave = e.target.closest('[data-save]');
      if (!asNew && !doSave) return;
      L.name = ($('nameIn').value.trim() || 'My loop').slice(0, 16);
      L.icon = pick.icon; L.color = pick.color;
      if (asNew || !exists) L.id = uid();
      const copy = clone(L);
      const i = S.loops.findIndex((x) => x.id === L.id);
      if (i >= 0) S.loops[i] = copy; else S.loops.push(copy);
      S.dirty = false; save(); closeModal(); renderLoopId(); renderShelf();
      flash(`${esc(L.icon)} <b>${esc(L.name)}</b> saved! Use it in the 🎬 SONG MAKER`);
      const card = $('shelfList').querySelector(`[data-id="${L.id}"]`);
      if (card) { card.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' }); card.classList.add('pop'); }
    });
    const inp = $('nameIn');
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') modal.querySelector('[data-save]').click(); });
  }

  // ---------- shelf (saved loops) ----------
  function renderShelf() {
    const list = $('shelfList');
    if (!S.loops.length) {
      list.innerHTML = '<div class="empty">No loops yet. Make one in the 🎛️ LOOP MAKER and press 💾 SAVE!</div>';
      return;
    }
    list.innerHTML = S.loops.map((L) => `<div class="card${L.id === D().id ? ' editing' : ''}${P.previewId === L.id ? ' playing' : ''}" data-id="${L.id}" style="--lc:${L.color}">
      <span class="ic">${L.icon}</span><span class="nm">${esc(L.name)}</span><span class="bt">${beatsOf(L)} beats</span>
      <button class="pv" data-pv="${L.id}" title="Listen">${P.previewId === L.id ? '■' : '▶'}</button></div>`).join('');
  }
  // tap = open (loop maker) or listen (song maker); drag up = put it in the song
  let drag = null;
  $('shelfList').addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.card');
    if (!card || e.button > 0) return;
    drag = { kind: 'new', id: card.dataset.id, x0: e.clientX, y0: e.clientY, card, moved: false, pv: !!e.target.closest('.pv') };
  });
  function openLoop(id) {
    const L = loopById(id);
    if (!L) return;
    const go = () => { if (P.on) stop(); S.draft = clone(L); S.dirty = false; save(); renderLoopId(); layoutGrid(); renderShelf(); };
    if (S.dirty && hasNotes(D()) && D().id !== id) confirmBox(`Open ${esc(L.icon)} ${esc(L.name)}?`, 'The loop you are making is not saved yet. It will be lost!', 'OPEN IT', go);
    else go();
  }
  function preview(id) {
    if (P.kind === 'preview' && P.previewId === id) stop();
    else start('preview', { loopId: id });
  }

  // ---------- song maker ----------
  const tl = $('tl'), lanes = $('lanes'), tlWrap = $('tlWrap');
  let PXB = 32, LH = 64, selected = null;
  function songBeats() { return Math.max(64, Math.ceil((songEndBeats() + 24) / 8) * 8); }
  function renderSong() {
    PXB = innerWidth < 600 ? 24 : 32;
    LH = Math.max(46, Math.min(80, Math.floor((tlWrap.clientHeight - 34) / LANES)));
    const nb = songBeats();
    tl.style.width = nb * PXB + 'px';
    tl.style.setProperty('--pxb', PXB + 'px');
    tl.style.setProperty('--lh', LH + 'px');
    let r = '';
    for (let b = 0; b < nb; b += 4) r += `<div class="tick" style="left:${b * PXB}px">${b / 4 + 1}</div>`;
    $('ruler').innerHTML = r;
    lanes.style.height = LANES * LH + 'px';
    let h = '';
    for (let i = 0; i < LANES; i++) h += `<div class="lane" style="top:${i * LH}px"></div>`;
    for (const b of S.song.blocks) {
      const L = loopById(b.loop);
      if (!L) continue;
      h += `<div class="block${selected === b.id ? ' sel' : ''}" data-b="${b.id}" style="left:${b.start * PXB}px;top:${b.lane * LH + 3}px;width:${b.len * PXB - 2}px;height:${LH - 6}px;--lc:${L.color};--rep:${beatsOf(L) * PXB}px">
        <span class="lab"><span class="ic">${L.icon}</span><span class="nm">${esc(L.name)}</span></span>
        <span class="grip" title="Pull to make it longer">⇔</span>
        ${selected === b.id ? '<button class="x" data-x title="Take it out">✕</button><button class="dup" data-dup title="Copy it">⧉</button>' : ''}</div>`;
    }
    lanes.innerHTML = h;
    placeHead(P.kind === 'song' ? P.step : S.songPos * SPB);
  }
  function placeHead(st, follow) {
    const x = (st / SPB) * PXB;
    $('songHead').style.left = x + 'px';
    if (follow) {
      const w = tlWrap.clientWidth;
      if (x > tlWrap.scrollLeft + w * 0.8 || x < tlWrap.scrollLeft) tlWrap.scrollLeft = Math.max(0, x - w * 0.2);
    }
  }
  $('ruler').addEventListener('click', (e) => {
    const r = tl.getBoundingClientRect();
    S.songPos = Math.max(0, Math.round((e.clientX - r.left) / PXB));
    if (P.kind === 'song') { start('song'); } else placeHead(S.songPos * SPB);
    save();
  });
  $('toStart').addEventListener('click', () => { S.songPos = 0; tlWrap.scrollLeft = 0; if (P.kind === 'song') start('song'); else placeHead(0); save(); });
  $('clearSong').addEventListener('click', () => {
    if (!S.song.blocks.length) return;
    confirmBox('Clear the whole song?', 'Your loops stay safe in MY LOOPS.', '🗑️ CLEAR', () => { stop(); S.song.blocks = []; S.songPos = 0; selected = null; save(); renderSong(); });
  });

  const free = (lane, start, len, skip) => start >= 0 && lane >= 0 && lane < LANES &&
    !S.song.blocks.some((b) => b.id !== skip && b.lane === lane && start < b.start + b.len && b.start < start + len);
  // nearest free spot: the lane under the finger first, then the others
  function findSpot(lane, start, len, skip) {
    const order = [lane]; for (let d = 1; d < LANES; d++) order.push(lane + d, lane - d);
    for (const l of order) if (free(l, start, len, skip)) return { lane: l, start };
    return null;
  }
  function songXY(e) {
    const r = lanes.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, inside: e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10 && e.clientX >= tlWrap.getBoundingClientRect().left };
  }

  lanes.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.block');
    if (!el) { if (selected) { selected = null; renderSong(); } return; }
    const b = S.song.blocks.find((x) => x.id === el.dataset.b);
    if (!b) return;
    if (e.target.closest('[data-x]')) { S.song.blocks = S.song.blocks.filter((x) => x !== b); selected = null; save(); renderSong(); return; }
    if (e.target.closest('[data-dup]')) {
      const spot = findSpot(b.lane, b.start + b.len, b.len) || findSpot(b.lane, songEndBeats(), b.len);
      if (spot) { const nb = { ...b, id: uid(), ...spot }; S.song.blocks.push(nb); selected = nb.id; save(); renderSong(); }
      return;
    }
    e.preventDefault();
    const p = songXY(e);
    drag = { kind: e.target.closest('.grip') ? 'resize' : 'move', b, el, x0: e.clientX, y0: e.clientY, grab: p.x - b.start * PXB, moved: false, orig: { ...b } };
  });

  function autoScroll(e) {
    const r = tlWrap.getBoundingClientRect();
    if (e.clientX > r.right - 40) tlWrap.scrollLeft += 12;
    else if (e.clientX < r.left + 40) tlWrap.scrollLeft -= 12;
  }
  const ghost = $('ghost');
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    if (drag.kind === 'new') {
      // in the song maker, pull a card up to use it; sideways is for scrolling the shelf
      if (!drag.moved && (mode !== 'song' || drag.pv || Math.abs(dx) > Math.abs(dy))) { drag = null; return; }
      if (!drag.moved) {
        const L = loopById(drag.id);
        drag.L = L;
        ghost.innerHTML = `<span class="ic">${L.icon}</span><span class="nm">${esc(L.name)}</span>`;
        ghost.style.setProperty('--lc', L.color);
        ghost.style.width = beatsOf(L) * PXB + 'px';
        ghost.style.height = LH - 6 + 'px';
        ghost.hidden = false;
      }
      drag.moved = true;
      const p = songXY(e);
      let ok = false;
      if (p.inside) {
        const lane = Math.max(0, Math.min(LANES - 1, Math.floor(p.y / LH)));
        const st = Math.max(0, Math.round((p.x - 12) / PXB));
        drag.spot = findSpot(lane, st, beatsOf(drag.L));
        ok = !!drag.spot;
        autoScroll(e);
      } else drag.spot = null;
      ghost.classList.toggle('bad', p.inside && !ok);
      ghost.classList.toggle('ok', ok);
      ghost.style.transform = `translate(${e.clientX - 12}px, ${e.clientY - (LH - 6) / 2}px)`;
      return;
    }
    if (drag.kind === 'move' || drag.kind === 'resize') {
      drag.moved = true;
      e.preventDefault();
      autoScroll(e);
      const p = songXY(e), b = drag.b;
      if (drag.kind === 'move') {
        const lane = Math.max(0, Math.min(LANES - 1, Math.floor(p.y / LH)));
        const st = Math.max(0, Math.round((p.x - drag.grab) / PXB));
        const spot = findSpot(lane, st, b.len, b.id);
        if (spot && spot.lane === lane) { b.lane = spot.lane; b.start = spot.start; }
        drag.el.classList.toggle('bad', !(spot && spot.lane === lane));
        drag.el.style.left = (p.x - drag.grab) + 'px';
        drag.el.style.top = (Math.max(0, Math.min(LANES - 1, p.y / LH - 0.5)) * LH + 3) + 'px';
      } else {
        let len = Math.max(1, Math.round((p.x - b.start * PXB) / PXB));
        while (len > 1 && !free(b.lane, b.start, len, b.id)) len--;
        if (len !== b.len) { b.len = len; drag.el.style.width = len * PXB - 2 + 'px'; }
      }
    }
  }, { passive: false });

  function endDrag(e) {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === 'new') {
      ghost.hidden = true;
      if (!d.moved) {
        if (d.pv || mode === 'song') preview(d.id);
        else openLoop(d.id);
        return;
      }
      if (d.spot && e.type === 'pointerup') {
        const nb = { id: uid(), loop: d.id, lane: d.spot.lane, start: d.spot.start, len: beatsOf(d.L) };
        S.song.blocks.push(nb); selected = nb.id; save(); renderSong();
        Sound.init(); playLoopStep(d.L, 0, Sound.now() + 0.02);
      }
      return;
    }
    if (!d.moved) { selected = selected === d.b.id ? null : d.b.id; renderSong(); return; }
    d.el.classList.remove('bad');
    if (P.kind === 'song') P.endStep = songEndBeats() * SPB;
    save(); renderSong();
  }
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', (e) => { if (drag && drag.kind !== 'new') { Object.assign(drag.b, drag.orig); } drag = null; ghost.hidden = true; if (mode === 'song') renderSong(); });

  // ---------- start ----------
  renderLoopId(); renderPens(); renderShelf();
  setMode('loop');
  // stop the music when the page is hidden (tablet locked, other tab)
  document.addEventListener('visibilitychange', () => { if (document.hidden && P.on) stop(); });
})();

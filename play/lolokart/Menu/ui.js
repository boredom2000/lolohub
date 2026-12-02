// LK.UI: the DOM side of Lolo Kart. Driver info + cards, track cards, HUD, results podium + confetti.
// No game logic here (the flow between screens lives in Menu/flow.js = LK.Menu).
'use strict';
(function (LK) {
  const $ = (id) => document.getElementById(id);
  const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------------------------------------------------------------- the 8 powers (shared by HUD + menus)
  // The engine's table (LK.POWERS in js/powers.js: name, icon, color) wins; we add the HUD words (hit, blurb).
  // LK.POWER_INFO and LK.POWERS end up the same object.
  const POWERS = {
    turbo:  { name: 'TURBO PEPPER',  icon: '🌶️', color: '#ff3b1a', hit: 'VROOOM!', blurb: 'Huge flaming boost' },
    goo:    { name: 'GOO BLOB',      icon: '🟢', color: '#3ddc3d', hit: 'SPLAT!',  blurb: 'Drop it: the next kart spins' },
    boing:  { name: 'BOING GLOVE',   icon: '🥊', color: '#ff2f4a', hit: 'BOING!',  blurb: 'Flies ahead and flips a kart' },
    bubble: { name: 'BUBBLE SHIELD', icon: '🫧', color: '#7fe8ff', hit: 'POP!',    blurb: 'Blocks one hit' },
    zap:    { name: 'ZAP CLOUD',     icon: '⚡', color: '#ffe81a', hit: 'ZAP!',    blurb: 'Shrinks everyone ahead' },
    magnet: { name: 'COIN MAGNET',   icon: '🧲', color: '#ff5ab4', hit: 'YOINK!',  blurb: 'Sucks in coins' },
    ghost:  { name: 'GHOST MODE',    icon: '👻', color: '#c8b8ff', hit: 'BOO!',    blurb: 'Nothing can touch you' },
    honk:   { name: 'MEGA HONK',     icon: '📯', color: '#ffb21a', hit: 'HONK!',   blurb: 'Shockwave blasts karts away' },
  };
  LK.POWER_INFO = LK.POWER_INFO || LK.POWERS || {};
  if (!LK.POWERS) LK.POWERS = LK.POWER_INFO;
  for (const id in POWERS) LK.POWER_INFO[id] = Object.assign({}, POWERS[id], LK.POWER_INFO[id] || {});
  const POWER_IDS = LK.POWER_IDS || Object.keys(LK.POWER_INFO);
  const power = (id) => LK.POWER_INFO[id] || null;

  // character colour that reads on a dark panel (very dark bodies fall back to the accent)
  function lightColor(d) {
    const c = d.color >>> 0, r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255;
    return (r * 0.3 + g * 0.59 + b * 0.11) < 70 && d.accent != null ? hex(d.accent) : hex(c);
  }
  const tagline = (d) => (d.tagline && !/^TODO/i.test(d.tagline) ? d.tagline : '');
  const emoji = (d) => d.emoji || '🏎️';
  const COIN_MAX = () => LK.COIN_MAX || LK.MAX_COINS || 10;
  const coinHTML = '<i class="coin"></i>';

  const UI = {
    $, hex, esc, power, lightColor, tagline, emoji, coinHTML,

    // ---------------------------------------------------------------- kart thumbnails (one render each, cached)
    _thumbs: null,
    thumbs() {
      if (this._thumbs) return this._thumbs;
      const out = {};
      let r;
      try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return (this._thumbs = out); }
      r.setSize(240, 180, false);
      const cam = new THREE.PerspectiveCamera(32, 240 / 180, 0.1, 100);
      for (const d of LK.DRIVERS) {
        try {
          const sc = new THREE.Scene();
          sc.add(new THREE.HemisphereLight(0xffffff, 0x664488, 0.9));
          const l = new THREE.DirectionalLight(0xffffff, 0.8); l.position.set(4, 8, 6); sc.add(l);
          const k = LK.buildKart(d);
          k.rotation.y = 0.35;
          (k.userData.flames || []).forEach((f) => (f.visible = false));
          sc.add(k);
          const s = d.size || 1;
          cam.position.set(5.2 * s, 3.6 * s, 7.2 * s);
          cam.lookAt(0, 1.1 * s, 0);
          r.render(sc, cam);
          out[d.id] = r.domElement.toDataURL();
        } catch (e) { console.warn('thumb', d.id, e); }
      }
      r.dispose();
      if (r.forceContextLoss) r.forceContextLoss();
      return (this._thumbs = out);
    },
    thumbImg(d) { const t = this.thumbs()[d.id]; return t ? `<img src="${t}" alt="" draggable="false">` : `<span class="emo">${emoji(d)}</span>`; },
    powerBadge(id, small) {
      const p = power(id);
      if (!p) return '';
      return `<span class="pbadge${small ? ' sm' : ''}" style="--pc:${p.color}"><span class="pi">${p.icon}</span>${small ? '' : `<span class="pn">${p.name}</span>`}</span>`;
    },

    // ---------------------------------------------------------------- driver select
    buildDriverGrid(onPick, onConfirm) {
      const grid = $('driverGrid');
      grid.innerHTML = '';
      LK.DRIVERS.forEach((d, i) => {
        const b = document.createElement('button');
        b.className = 'card';
        b.dataset.nav = '';
        b.style.setProperty('--dc', lightColor(d));
        b.innerHTML = `${this.thumbImg(d)}<span class="cn">${esc(d.name)}</span>${this.powerBadge(d.signature, true)}`;
        b.addEventListener('click', () => { if (b.classList.contains('sel')) onConfirm(); else onPick(i); });
        b._onNav = () => onPick(i);
        grid.appendChild(b);
      });
      const gs = $('gauges');
      gs.innerHTML = '';
      for (const [key, label, c] of [['speed', 'SPEED', '#ff2fd6'], ['accel', 'ACCEL', '#7dff2f'], ['handling', 'HANDLING', '#19f7ff'], ['weight', 'WEIGHT', '#ffb21a']]) {
        const row = document.createElement('div');
        row.className = 'gauge';
        row.style.setProperty('--c', c);
        row.innerHTML = `<span>${label}</span><div class="bar" data-k="${key}">${'<i></i>'.repeat(10)}</div>`;
        gs.appendChild(row);
      }
    },
    showDriver(i) {
      const d = LK.DRIVERS[i];
      if (!d) return;
      [...$('driverGrid').children].forEach((c, j) => c.classList.toggle('sel', j === i));
      const col = lightColor(d);
      $('screenDriver').style.setProperty('--dc', col);
      $('dEmoji').textContent = emoji(d);
      $('dName').textContent = d.name;
      $('dClass').textContent = d.label;
      $('dTag').textContent = tagline(d);
      $('dTag').classList.toggle('hidden', !tagline(d));
      const p = power(d.signature);
      $('dPower').innerHTML = p ? `<span class="p-icon" style="--pc:${p.color}">${p.icon}</span><div><small>SIGNATURE POWER</small><b>${p.name}</b><em>${esc(p.blurb || '')}</em></div>` : '';
      const st = LK.gaugeStats(d);
      document.querySelectorAll('#gauges .bar').forEach((bar) => {
        const v = st[bar.dataset.k];
        [...bar.children].forEach((seg, j) => { seg.classList.toggle('on', j < v); seg.style.transitionDelay = j * 0.025 + 's'; });
      });
      const info = $('driverInfo');
      info.classList.remove('pop'); void info.offsetWidth; info.classList.add('pop');
    },

    // ---------------------------------------------------------------- track cards (solo + online lobby)
    TRACK_COLORS: ['#2a9dff', '#ff2fd6', '#19c8ff', '#ff5a1a', '#2fc94a', '#8ad8ff', '#ff9a1a', '#d85aff', '#ff3b3b', '#2ad8c8'],
    buildTrackCards(container, onPick) {
      container.innerHTML = '';
      return LK.tracks.map((t, i) => {
        const b = document.createElement('button');
        b.className = 'tcard';
        b.dataset.nav = '';
        b.dataset.key = 't:' + t.id;
        b.style.setProperty('--tc', t.color || this.TRACK_COLORS[i % this.TRACK_COLORS.length]);
        const best = LK.store.get('best.' + t.id, null);
        const diff = LK.clamp(t.difficulty || 1, 1, 3);
        b.innerHTML = `<span class="tnum">${i + 1}</span><canvas width="320" height="190"></canvas>
          <div class="tname">${esc(t.name)}</div>
          <div class="tblurb">${esc(t.blurb || '')}</div>
          <div class="tmeta"><span class="stars" title="difficulty">${'★'.repeat(diff)}<s>${'★'.repeat(3 - diff)}</s></span><span class="tbest">${best ? '🏆 ' + LK.fmtTime(best) : ''}</span></div>`;
        b.addEventListener('click', () => onPick(i, t));
        container.appendChild(b);
        try {
          const cv = b.querySelector('canvas');
          LK.getTrack(t.id).drawMap(cv.getContext('2d'), cv.width, cv.height, { heightColors: true, line: 8, outline: 15, pad: 18, start: 8 });
        } catch (e) { console.warn('minimap', t.id, e); }
        return b;
      });
    },
    buildTrackGrid(onPick) { return this.buildTrackCards($('trackGrid'), onPick); },
    selectTrack(i) { [...$('trackGrid').children].forEach((c, j) => c.classList.toggle('sel', j === i)); },

    // ---------------------------------------------------------------- HUD
    initMinimap(track) {
      const c = document.createElement('canvas');
      c.width = c.height = 180;
      this.mapMapper = track.drawMap(c.getContext('2d'), 180, 180, { line: 5, outline: 10, color: '#ffffff', pad: 12 });
      this.mapBase = c;
      this.lastPos = 0;
      this.h = { coins: null, item: undefined, roll: false, fx: '', spin: 0, shrink: 0 };
      $('coinBox').classList.add('hidden');
      $('itemSlot').classList.add('hidden');
      $('effects').innerHTML = '';
      this.setItemBtn(null, false);
    },
    drawMinimap(race, me) {
      const g = $('minimap').getContext('2d');
      g.clearRect(0, 0, 180, 180);
      if (!this.mapBase) return;
      g.drawImage(this.mapBase, 0, 0);
      const draw = (k, r, col, stroke, lw) => {
        const p = this.mapMapper(k.x, k.z);
        g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2); g.fill();
        g.lineWidth = lw; g.strokeStyle = stroke; g.stroke();
      };
      for (const k of race.karts) if (k !== me) draw(k, 5, lightColor(LK.charById(k.driverId)), '#000', 2.5);
      if (me) draw(me, 8, lightColor(LK.charById(me.driverId)), '#fff', 3.5);
    },
    hud(race, me) {
      if (!me) return;
      const h = this.h || (this.h = {});
      const lap = Math.min(race.laps, Math.max(1, me.lap));
      $('lapVal').textContent = `${lap}/${race.laps}`;
      $('lapBox').classList.toggle('final', lap === race.laps && !me.finished);
      $('timeVal').textContent = LK.fmtTime(me.finished ? me.finishTime : race.time);
      $('lapTimeVal').textContent = me.lapTimes && me.lapTimes.length ? 'LAST ' + LK.fmtTime(me.lapTimes[me.lapTimes.length - 1]) : '';
      const pos = race.placeOf(me);
      if (pos !== this.lastPos) {
        $('posVal').textContent = pos;
        $('posSuf').textContent = LK.ordinal(pos).slice(String(pos).length);
        $('posSmall').textContent = '/' + race.karts.length;
        const pb = $('posBox');
        pb.dataset.p = pos <= 3 ? pos : '';
        pb.classList.remove('pop', 'up', 'down'); void pb.offsetWidth;
        pb.classList.add('pop', this.lastPos && pos < this.lastPos ? 'up' : 'down');
        this.lastPos = pos;
      }
      $('speedVal').textContent = Math.round(Math.abs(me.fs) * 3.6 * 1.2);
      $('wrongWay').classList.toggle('on', me.wrongWayT > 0.8 && !me.finished);

      // coins
      if (me.coins !== undefined) {
        const box = $('coinBox');
        box.classList.remove('hidden');
        if (me.coins !== h.coins) {
          $('coinVal').textContent = me.coins;
          $('coinMax').textContent = '/' + COIN_MAX();
          box.classList.toggle('full', me.coins >= COIN_MAX());
          if (h.coins != null) { box.classList.remove('gain', 'lose'); void box.offsetWidth; box.classList.add(me.coins > h.coins ? 'gain' : 'lose'); }
          h.coins = me.coins;
        }
      }

      // item slot (+ the touch ITEM button)
      if (me.item !== undefined || me.itemRoll !== undefined) {
        $('itemSlot').classList.remove('hidden');
        const rolling = me.itemRoll > 0;
        if (rolling) {
          const p = power(POWER_IDS[Math.floor(performance.now() / 70) % POWER_IDS.length]);
          $('itemIcon').textContent = p.icon;
          $('itemName').textContent = '???';
          this.setItemBtn(p, true);
          h.item = '?roll';
        } else if (me.item !== h.item) {
          const p = me.item ? power(me.item) : null;
          $('itemIcon').textContent = p ? p.icon : '';
          $('itemName').textContent = p ? p.name : '';
          const slot = $('itemSlot');
          slot.style.setProperty('--pc', p ? p.color : '#fff');
          slot.classList.remove('got'); void slot.offsetWidth;
          if (p) slot.classList.add('got');
          this.setItemBtn(p, false);
          h.item = me.item;
        }
        $('itemSlot').classList.toggle('rolling', rolling);
        $('itemSlot').classList.toggle('empty', !rolling && !me.item);
      }

      // effects (shield / ghost / shrink / dizzy) + fallback hit banners when no event arrives
      let fx = '';
      const chip = (id, t) => { const p = power(id); fx += `<span class="fx" style="--pc:${p.color}">${p.icon}<b>${Math.ceil(t)}</b></span>`; };
      if (me.shieldT > 0) chip('bubble', me.shieldT);
      if (me.ghostT > 0) chip('ghost', me.ghostT);
      if (me.shrinkT > 0) chip('zap', me.shrinkT);
      if (me.spinT > 0 || me.flipT > 0) fx += '<span class="fx dizzy">💫</span>';
      if (fx !== h.fx) { $('effects').innerHTML = fx; h.fx = fx; }
      const now = performance.now();
      if (me.shrinkT > 0 && !(h.shrink > 0) && now - (this.hitT || 0) > 600) this.hitBanner('zap');
      if (me.spinT > 0 && !(h.spin > 0) && now - (this.hitT || 0) > 600) this.hitBanner(null, 'WHOOPS!');
      h.spin = me.spinT; h.shrink = me.shrinkT;

      this.drawMinimap(race, me);
    },
    setItemBtn(p, rolling) {
      const b = $('itemBtn');
      if (!b) return;
      b.querySelector('.ib-icon').textContent = p ? p.icon : '';
      b.classList.toggle('has', !!p && !rolling);
      b.classList.toggle('rolling', !!rolling);
      b.style.setProperty('--pc', p ? p.color : '#888');
    },
    // Called by the race flow for every race event (optional: the HUD also works from kart state alone).
    raceEvent(e, me) {
      if (!me) return;
      const mine = e.id === me.id || e.a === me.id || e.b === me.id || e.target === me.id || e.victim === me.id;
      const pid = e.power || e.item || e.kind;
      if (e.type === 'hit' && mine && (e.by == null || e.by !== me.id)) this.hitBanner(pid);
      else if (e.type === 'hit' && e.by === me.id) this.hitBanner(pid, 'GOTCHA!', true);
      else if (e.type === 'shield' && mine) this.hitBanner('bubble', 'BLOCKED!');
      else if (e.type === 'use' && e.id === me.id && power(pid)) this.banner(power(pid).name + '!');
    },
    hitBanner(pid, text, good) {
      const p = pid ? power(pid) : null;
      this.hitT = performance.now();
      const el = $('hitBanner');
      el.textContent = text || (p ? p.hit : 'OUCH!');
      el.style.setProperty('--pc', p ? p.color : '#ff2fd6');
      el.classList.toggle('good', !!good);
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    },
    countdown(text, go) {
      const el = $('countdown');
      el.textContent = text;
      el.classList.toggle('go', !!go);
      el.classList.remove('anim'); void el.offsetWidth; el.classList.add('anim');
    },
    banner(text, stay) {
      const el = $('banner');
      el.textContent = text;
      el.classList.remove('show', 'stay'); void el.offsetWidth;
      el.classList.add(stay ? 'stay' : 'show');
    },
    clearBanner() {
      $('banner').classList.remove('show', 'stay');
      $('hitBanner').classList.remove('show');
      $('countdown').classList.remove('anim'); $('countdown').textContent = '';
    },

    // ---------------------------------------------------------------- results (podium + confetti)
    // opts: { names: { [driverId]: name }, online: bool }
    showResults(race, meId, opts) {
      opts = opts || {};
      const res = race.results ? race.results() : race;
      const me = res.find((r) => r.id === meId) || null;
      const kartOf = (r) => (race.karts ? race.karts.find((k) => k.id === r.id) : null);
      const who = (r) => (r.id === meId ? 'YOU' : opts.names && opts.names[r.driverId] ? opts.names[r.driverId] : opts.online ? 'AI' : '');
      const coinsOf = (r) => { const k = kartOf(r); if (!k) return null; return k.coinsGot != null ? k.coinsGot : k.coins != null ? k.coins : null; };
      // TRUE SOLO (no bots): no "you win", just the time
      $('resTitle').textContent = !me ? 'RESULTS' : res.length === 1 ? 'FINISHED! ' + LK.fmtTime(me.time) : me.place === 1 ? 'YOU WIN!' : me.place <= 3 ? 'PODIUM! ' + LK.ordinal(me.place).toUpperCase() : LK.ordinal(me.place).toUpperCase() + ' PLACE!';
      $('resTitle').className = me && me.place === 1 ? 'win' : '';
      $('resTrack').textContent = race.track ? race.track.def.name : '';

      const pod = $('podium');
      pod.innerHTML = '';
      for (const place of [2, 1, 3]) {
        const r = res[place - 1];
        if (!r) continue;
        const d = LK.charById(r.driverId);
        const c = coinsOf(r);
        const el = document.createElement('div');
        el.className = 'pod p' + place + (r.id === meId ? ' me' : '');
        el.style.setProperty('--dc', lightColor(d));
        el.innerHTML = `<div class="pod-kart">${this.thumbImg(d)}</div>
          <div class="pod-name">${esc(d.name)}${who(r) ? `<small>${esc(who(r))}</small>` : ''}</div>
          <div class="pod-block"><b>${place}</b><span>${r.estimated ? '~' : ''}${LK.fmtTime(r.time)}</span>${c != null ? `<span class="pod-coins">${coinHTML}${c}</span>` : ''}</div>`;
        pod.appendChild(el);
      }

      const list = $('resList');
      list.innerHTML = '';
      res.forEach((r, i) => {
        const d = LK.charById(r.driverId);
        const c = coinsOf(r);
        const li = document.createElement('li');
        if (r.id === meId) li.className = 'me';
        li.style.animationDelay = 0.5 + i * 0.07 + 's';
        li.innerHTML = `<span class="pl">${LK.ordinal(r.place)}</span><span class="chip" style="background:${lightColor(d)}"></span>
          <span class="nm">${esc(d.name)}${who(r) ? ` <small>${esc(who(r))}</small>` : ''}</span>
          <span class="cc">${c != null ? coinHTML + c : ''}</span><span class="tm">${r.estimated ? '~' : ''}${LK.fmtTime(r.time)}</span>`;
        list.appendChild(li);
      });
      $('results').classList.remove('hidden');
      const colors = res.slice(0, 3).map((r) => lightColor(LK.charById(r.driverId)));
      this.confetti(colors.concat(['#ffe81a', '#ff2fd6', '#19f7ff', '#7dff2f']), me && me.place <= 3 ? 260 : 110);
      return me;
    },
    hideResults() { $('results').classList.add('hidden'); this.confetti(null); },

    confetti(colors, n) {
      const cv = $('confetti');
      if (this._cf) { cancelAnimationFrame(this._cf); this._cf = 0; }
      const g = cv.getContext('2d');
      if (!colors) { g.clearRect(0, 0, cv.width, cv.height); return; }
      const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
      const P = [];
      for (let i = 0; i < n; i++) {
        P.push({ x: Math.random() * W, y: -Math.random() * H * 0.8 - 20, vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 160,
          r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12, w: 7 + Math.random() * 9, h: 4 + Math.random() * 6, c: colors[i % colors.length], ph: Math.random() * 6.28 });
      }
      let last = performance.now(), t = 0;
      const step = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
        g.clearRect(0, 0, W, H);
        let alive = 0;
        for (const p of P) {
          p.vy += 60 * dt; p.x += (p.vx + Math.sin(t * 3 + p.ph) * 50) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          if (p.y > H + 20) { if (t < 3.5) { p.y = -20; p.x = Math.random() * W; p.vy = 80 + Math.random() * 120; } else continue; }
          alive++;
          g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(t * 5 + p.ph)) * 0.8 + 0.2);
          g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.5; g.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          g.restore();
        }
        if (alive) this._cf = requestAnimationFrame(step); else { this._cf = 0; g.clearRect(0, 0, W, H); }
      };
      this._cf = requestAnimationFrame(step);
    },
  };
  LK.UI = UI;
})(window.LK);

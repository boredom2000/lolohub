// LK.Menu: the menu flow. Title -> driver select -> track select -> (solo race), or Title -> online lobby.
// Owns the menu 3D podium scene, keyboard navigation of every menu/overlay, and the online lobby screens.
// The race itself is LK.Game (js/main.js): LK.Game.startRace(setup), LK.Game.quitRace().
//
// API (for main.js)
//   LK.Menu.show(name)      'title' | 'driver' | 'track' | 'lobby'   (menu mode: hides HUD + touch controls)
//   LK.Menu.hide()          race mode (shows HUD + touch controls)
//   LK.Menu.raceOver(race, meId)   show the results podium (solo or online buttons, by LK.Menu.mode)
//   LK.Menu.afterRace()     where to go after quitting a race: 'track' (solo) or 'lobby' (online)
//   LK.Menu.render(dt, renderer, camera)   draw the podium scene (call every frame while not racing)
//   LK.Menu.mode            'solo' | 'online';   LK.Menu.screen  current screen (null while racing)
//   LK.Menu.startSolo()     build the solo grid from the chosen driver + track and call LK.Game.startRace(setup)
'use strict';
(function (LK) {
  const UI = LK.UI, $ = UI.$, Sfx = LK.Sfx, esc = UI.esc;
  const Online = LK.Online;
  const qs = new URLSearchParams(location.search);
  const SCREENS = { title: 'screenTitle', driver: 'screenDriver', track: 'screenTrack', lobby: 'screenLobby' };
  const Game = () => LK.Game || {};
  const click = () => { try { Sfx.unlock(); Sfx.click(); } catch (e) { /* no audio */ } };

  const M = {
    screen: null, mode: 'solo', open: false, clock: 0,
    driver: LK.clamp(LK.store.get('driver', 0) | 0, 0, LK.DRIVERS.length - 1),
    trackIdx: LK.clamp(LK.store.get('track', 0) | 0, 0, LK.tracks.length - 1),
  };

  // ================================================================ podium scene
  const P = { scene: new THREE.Scene(), kart: null, kartId: null, cache: {}, spin: 0, titleT: 0, titleIdx: M.driver, bob: 0 };
  {
    const sc = P.scene;
    sc.background = new THREE.Color(0x14002a);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x6633aa, 0.85));
    const l = new THREE.DirectionalLight(0xffffff, 0.9); l.position.set(5, 10, 8); sc.add(l);
    P.rayCanvas = document.createElement('canvas'); P.rayCanvas.width = P.rayCanvas.height = 512;
    P.rayTex = new THREE.CanvasTexture(P.rayCanvas);
    P.rays = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshBasicMaterial({ map: P.rayTex }));
    P.rays.position.set(0, 2, -18);
    sc.add(P.rays);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4, 0.8, 32), LK.toon(0xffe81a));
    pod.position.y = -0.4; sc.add(pod);
    const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.6, 32), LK.toon(0x19f7ff));
    pod2.position.y = -1.0; sc.add(pod2);
    P.pod = pod;
    // little stars orbiting the podium
    P.stars = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: [0xffe81a, 0xff2fd6, 0x19f7ff][i % 3] }));
      sc.add(s); P.stars.push(s);
    }
  }
  function paintRays(css) {
    const g = P.rayCanvas.getContext('2d');
    g.fillStyle = '#2a0055'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = i % 2 ? css : '#3a0a7a';
      g.beginPath(); g.moveTo(256, 256);
      g.arc(256, 256, 400, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); g.fill();
    }
    const rg = g.createRadialGradient(256, 256, 10, 256, 256, 260);
    rg.addColorStop(0, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(20,0,42,0.55)');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    P.rayTex.needsUpdate = true;
  }
  function setPodiumKart(i) {
    const d = LK.DRIVERS[i];
    if (!d || P.kartId === d.id) return;
    if (P.kart) P.scene.remove(P.kart);
    let k = P.cache[d.id];
    if (!k) {
      try { k = LK.buildKart(d); } catch (e) { console.warn('buildKart', d.id, e); return; }
      (k.userData.flames || []).forEach((f) => (f.visible = false));
      P.cache[d.id] = k;
    }
    P.kart = k; P.kartId = d.id; P.bob = 0.35;
    P.scene.add(k);
    paintRays(UI.lightColor(d));
  }
  M.render = function (dt, renderer, camera) {
    M.clock += dt;
    const t = M.clock;
    P.spin += dt * 0.8;
    if (M.screen === 'title') {
      P.titleT += dt;
      if (P.titleT > 2.6) { P.titleT = 0; P.titleIdx = (P.titleIdx + 1) % LK.DRIVERS.length; setPodiumKart(P.titleIdx); }
    }
    if (P.kart) {
      const k = P.kart;
      k.rotation.y = P.spin;
      P.bob = Math.max(0, P.bob - dt);
      k.position.y = Math.sin(t * 2) * 0.08 + Math.sin(P.bob / 0.35 * Math.PI) * 0.9;
      const sq = 1 + Math.sin(P.bob / 0.35 * Math.PI * 2) * 0.08;
      k.scale.set(2 - sq, sq, 2 - sq);
      for (const w of k.userData.wheels || []) w.spin.rotation.x += dt * 3;
      for (const fn of k.userData.anim || []) { try { fn(t, dt, { fs: 4, steerVis: Math.sin(t) * 0.5, boostT: 0, item: null, spinT: 0 }); } catch (e) { /* ignore */ } }
    }
    P.stars.forEach((s, i) => {
      const a = t * 0.9 + (i / P.stars.length) * Math.PI * 2;
      s.position.set(Math.cos(a) * 5.2, 0.6 + Math.sin(t * 2 + i) * 0.5, Math.sin(a) * 5.2);
      s.rotation.y += dt * 3;
    });
    P.rays.rotation.z -= dt * 0.15;
    const portrait = innerHeight > innerWidth, asp = innerWidth / innerHeight;
    camera.fov = portrait ? 60 : 40;
    if (M.screen === 'driver') {
      if (portrait) { camera.position.set(0, 4.5, 19); camera.lookAt(0, -5.4, 0); }
      else { camera.position.set(0, 3.8, 12.5); camera.lookAt(3.6 * asp / 1.8, 1.4, 0); }
    } else if (M.screen === 'title') {
      camera.position.set(0, 5, portrait ? 21 : 17);
      camera.lookAt(0, portrait ? 0.6 : 1.4, 0);
    } else {
      camera.position.set(0, 4, 13);
      camera.lookAt(0, 1.5, 0);
    }
    camera.updateProjectionMatrix();
    renderer.render(P.scene, camera);
  };

  // ================================================================ screens
  M.show = function (name) {
    if (!SCREENS[name]) name = 'title';
    const prev = M.screen;
    M.screen = name; M.open = true;
    for (const k in SCREENS) $(SCREENS[k]).classList.toggle('hidden', k !== name);
    document.body.classList.add('menu');
    document.body.classList.remove('racing');
    for (const k in SCREENS) document.body.classList.toggle('scr-' + k, k === name);
    UI.hideResults();
    if (name === 'title') { P.titleT = 0; setPodiumKart(P.titleIdx); $('btnOnline').classList.toggle('hidden', !(Online && Online.available)); }
    if (name === 'driver') { M.mode = 'solo'; UI.showDriver(M.driver); setPodiumKart(M.driver); }
    if (name === 'track') {
      M.mode = 'solo';
      UI.buildTrackGrid((i) => { M.trackIdx = i; click(); M.startSolo(); }) // rebuilt: best times change
        .forEach((b, i) => { b._onNav = () => { M.trackIdx = i; UI.selectTrack(i); click(); }; });
      UI.selectTrack(M.trackIdx);
      const d = LK.DRIVERS[M.driver];
      $('trackDriver').innerHTML = `${UI.emoji(d)} <b style="color:${UI.lightColor(d)}">${esc(d.name)}</b> ${UI.powerBadge(d.signature, true)}`;
      setPodiumKart(M.driver);
    }
    if (name === 'lobby') { M.mode = 'online'; Lobby.enter(); }
    if (prev !== name) navDefault();
  };
  M.hide = function () {
    M.open = false; M.screen = null;
    for (const k in SCREENS) { $(SCREENS[k]).classList.add('hidden'); document.body.classList.remove('scr-' + k); }
    document.body.classList.remove('menu');
    document.body.classList.add('racing');
    UI.hideResults();
  };
  M.afterRace = function () {
    if (M.mode === 'online') {
      if (Online && Online.connected && Online.room && Online.room.phase === 'racing' && Online.myDriver()) Online.leave();
      M.show('lobby');
    } else M.show('track');
  };
  M.raceOver = function (race, meId) {
    const names = {};
    if (M.mode === 'online' && Online && Online.room) {
      for (const k of Online.room.karts || []) if (k.name) names[k.driverId] = k.name;
      for (const p of Online.room.players || []) if (p.driverId && p.name) names[p.driverId] = names[p.driverId] || p.name;
    }
    UI.showResults(race, meId, { names, online: M.mode === 'online' });
    $('resAgain').classList.toggle('hidden', M.mode === 'online');
    $('resTracks').classList.toggle('hidden', M.mode === 'online');
    $('resLobby').classList.toggle('hidden', M.mode !== 'online');
    navSel(M.mode === 'online' ? $('resLobby') : $('resTracks'));
  };

  // ---------------------------------------------------------------- solo
  M.pickDriver = function (i) {
    if (i === M.driver && M.screen === 'driver') return;
    M.driver = i; LK.store.set('driver', i);
    UI.showDriver(i); setPodiumKart(i); click();
  };
  M.startSolo = function () {
    if (!LK.Game || !LK.Game.startRace) { console.warn('LK.Game.startRace missing'); return; }
    Sfx.unlock();
    const t = LK.tracks[M.trackIdx];
    LK.store.set('track', M.trackIdx);
    M.mode = 'solo';
    // grid: AI drivers first, the player starts last - plenty to overtake
    const others = LK.DRIVERS.map((d, i) => i).filter((i) => i !== M.driver);
    const rng = LK.rng(Date.now() & 0xffff);
    for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
    // TRUE SOLO (M.alone): no AI at all, the player drives the track alone
    const setup = {
      trackId: t.id, laps: LK.LAPS, seed: (Date.now() & 0xffffff) || 1,
      entrants: (M.alone ? [] : others).map((i) => ({ driverId: LK.DRIVERS[i].id, kind: 'ai' }))
        .concat([{ driverId: LK.DRIVERS[M.driver].id, kind: 'local', playerId: LK.Net ? LK.Net.playerId : 'me' }]),
    };
    LK.Game.startRace(setup);
  };
  const afterAd = (fn) => (window.loloAd ? loloAd('race-over', fn) : fn());

  // ---------------------------------------------------------------- wiring
  {
    // title logo: one bouncing span per letter
    const logo = $('titleLogo');
    logo.innerHTML = logo.textContent.trim().split('').map((c, i) => (c === ' ' ? '<span class="sp"></span>' : `<span style="animation-delay:${i * 0.08}s">${c}</span>`)).join('');
    $('btnSolo').addEventListener('click', () => { click(); M.alone = false; M.show('driver'); });
    $('btnAlone').addEventListener('click', () => { click(); M.alone = true; M.show('driver'); });
    $('btnOnline').addEventListener('click', () => { click(); M.show('lobby'); });
    UI.buildDriverGrid((i) => M.pickDriver(i), () => { click(); M.show('track'); });
    $('driverNext').addEventListener('click', () => { click(); M.show('track'); });
    $('driverBack').addEventListener('click', () => { click(); M.show('title'); });
    $('trackBack').addEventListener('click', () => { click(); M.show('driver'); });
    $('resAgain').addEventListener('click', () => { click(); afterAd(() => M.startSolo()); });
    $('resTracks').addEventListener('click', () => { click(); afterAd(() => { if (Game().quitRace) Game().quitRace(); M.show('track'); }); });
    $('resLobby').addEventListener('click', () => { click(); if (Game().quitRace) Game().quitRace(); M.show('lobby'); });
  }

  // ================================================================ keyboard navigation (every menu + overlay)
  // Arrow keys / WASD move a highlight between [data-nav] elements by screen position; Enter/Space clicks it.
  let sel = null;
  function scope() {
    const ov = [...document.querySelectorAll('.overlay:not(.hidden)')].filter((o) => !o.classList.contains('lolo-gate'));
    if (ov.length) return ov[ov.length - 1];
    if (M.open && M.screen) return $(SCREENS[M.screen]);
    return null;
  }
  const visible = (el) => el && el.offsetParent !== null && !el.disabled && !el.closest('.hidden');
  const items = (root) => [...root.querySelectorAll('[data-nav]')].filter(visible);
  function navSel(el) {
    if (el === sel && (!el || el.classList.contains('kfocus'))) return;
    if (sel) sel.classList.remove('kfocus');
    sel = el || null;
    if (!sel) return;
    sel.classList.add('kfocus');
    if (document.body.classList.contains('kb')) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function navDefault() {
    const root = scope();
    if (!root) return navSel(null);
    let el = null;
    if (M.screen === 'driver' && root.id === 'screenDriver') el = $('driverGrid').children[M.driver];
    else if (M.screen === 'track' && root.id === 'screenTrack') el = $('trackGrid').children[M.trackIdx];
    const list = items(root);
    el = el && visible(el) ? el : list.find((x) => x.classList.contains('default')) || list[0];
    if (el === sel && el) return;
    navSel(el);
  }
  function navMove(dx, dy) {
    const root = scope();
    if (!root) return;
    const list = items(root);
    if (!list.length) return;
    if (!sel || !list.includes(sel)) return navDefault();
    const a = sel.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    for (const el of list) {
      if (el === sel) continue;
      const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const main = dx ? (bx - ax) * dx : (by - ay) * dy;
      if (main <= 4) continue;
      const side = dx ? Math.abs(by - ay) : Math.abs(bx - ax);
      // overlapping rows/columns are strongly preferred
      const overlap = dx ? (b.top < a.bottom && b.bottom > a.top) : (b.left < a.right && b.right > a.left);
      const s = main + side * (overlap ? 0.5 : 3) + (overlap ? 0 : 400);
      if (s < bs) { bs = s; best = el; }
    }
    if (!best) {
      // wrap around within the same row / column
      let far = null, fs = -Infinity;
      for (const el of list) {
        if (el === sel) continue;
        const b = el.getBoundingClientRect();
        const overlap = dx ? (b.top < a.bottom && b.bottom > a.top) : (b.left < a.right && b.right > a.left);
        if (!overlap) continue;
        const d = dx ? (ax - (b.left + b.width / 2)) * dx : (ay - (b.top + b.height / 2)) * dy;
        if (d > fs) { fs = d; far = el; }
      }
      best = far;
    }
    if (!best) return;
    navSel(best);
    if (best._onNav) best._onNav(); else click();
  }
  addEventListener('keydown', (e) => {
    const root = scope();
    if (!root) return;
    const typing = e.target && e.target.tagName === 'INPUT';
    document.body.classList.add('kb');
    const c = e.code;
    if (typing && !['Enter', 'Escape', 'ArrowUp', 'ArrowDown', 'Tab'].includes(c)) return;
    if (c === 'ArrowLeft' || (!typing && c === 'KeyA')) { e.preventDefault(); navMove(-1, 0); }
    else if (c === 'ArrowRight' || (!typing && c === 'KeyD')) { e.preventDefault(); navMove(1, 0); }
    else if (c === 'ArrowUp' || (!typing && c === 'KeyW')) { e.preventDefault(); navMove(0, -1); }
    else if (c === 'ArrowDown' || (!typing && c === 'KeyS')) { e.preventDefault(); navMove(0, 1); }
    else if (c === 'Tab') { e.preventDefault(); const l = items(root); if (l.length) { const i = l.indexOf(sel); navSel(l[(i + (e.shiftKey ? l.length - 1 : 1)) % l.length]); } }
    else if (c === 'Enter' || c === 'NumpadEnter' || (c === 'Space' && !typing)) {
      if (typing && e.target.id === 'nameInput') { e.preventDefault(); Lobby.submitName(); return; }
      if (!sel || !items(root).includes(sel)) navDefault();
      if (sel) { e.preventDefault(); sel.click(); }
    } else if ((c === 'Escape' || (c === 'Backspace' && !typing)) && root.classList.contains('screen')) {
      e.preventDefault();
      if (M.screen === 'driver') { click(); M.show('title'); }
      else if (M.screen === 'track') { click(); M.show('driver'); }
      else if (M.screen === 'lobby') { click(); Lobby.back(); }
    }
  });
  addEventListener('pointerdown', () => document.body.classList.remove('kb'), true);
  // keep the highlight sane when overlays open/close
  new MutationObserver(() => { const r = scope(); if (r && (!sel || !r.contains(sel) || !visible(sel))) navDefault(); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

  // ================================================================ online lobby
  const Lobby = {
    state: 'idle',     // idle | name | connecting | error | room
    built: '',         // what the grid holds right now (phase + track)
    countAt: 0, countFrom: 0, results: null, resultNames: {}, tick: 0, err: '',
    name() { return LK.store.get('name', ''); },
    enter() {
      if (!Online || !Online.available) { this.state = 'error'; this.err = 'ONLINE NEEDS THE KART SERVER'; return this.render(); }
      if (Online.connected) { this.state = 'room'; return this.render(); }
      if (!this.name()) { this.state = 'name'; return this.render(); }
      this.connect();
    },
    connect() {
      this.state = 'connecting'; this.render();
      Online.connect(this.name()).then(() => { this.state = 'room'; this.render(); })
        .catch(() => { this.state = 'error'; this.err = 'NO KART SERVER FOUND'; this.render(); });
    },
    back() { M.show('title'); },
    submitName() {
      const v = this.clean($('nameInput').value);
      if (!v) { const i = $('nameInput'); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); return; }
      LK.store.set('name', v);
      click();
      if (Online.connected) { Online.connect(v); this.state = 'room'; this.render(); } else this.connect();
    },
    clean(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10); },
    rename() { this.state = 'name'; this.render(); },
    buildTiles() {
      const t = $('nameTiles');
      if (t.childElementCount) return;
      const keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').concat(['␣', '⌫']);
      for (const k of keys) {
        const b = document.createElement('button');
        b.className = 'tile' + (k === '⌫' ? ' del' : k === '␣' ? ' spc' : '');
        b.textContent = k;
        b.dataset.nav = '';
        b._onNav = () => {};
        b.addEventListener('click', () => {
          const i = $('nameInput');
          if (k === '⌫') i.value = i.value.slice(0, -1);
          else if (i.value.length < 10) i.value = this.clean(i.value + (k === '␣' ? ' ' : k)) + (k === '␣' ? ' ' : '');
          i.value = i.value.toUpperCase().slice(0, 10);
          Sfx.unlock(); Sfx.tone(500 + Math.random() * 400, 0.05, 'square', 0.07);
          b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
        });
        t.appendChild(b);
      }
    },

    // one rebuild per phase; labels update on every room event
    render() {
      if (M.screen !== 'lobby') return;
      const st = this.state, room = Online && Online.room;
      $('lobbyName').classList.toggle('hidden', st !== 'name');
      $('lobbyMsg').classList.toggle('hidden', st !== 'connecting' && st !== 'error');
      $('lobbyRoom').classList.toggle('hidden', st !== 'room' || !room);
      $('lobbyRename').classList.toggle('hidden', st !== 'room');
      if (st === 'name') {
        this.buildTiles();
        $('lobbyTitle').textContent = 'ONLINE RACE';
        $('lobbySub').textContent = '';
        const i = $('nameInput');
        if (!i.value) i.value = this.name();
        if (!document.body.classList.contains('touch')) setTimeout(() => i.focus(), 30);
        navSel($('nameGo'));
        return;
      }
      if (st === 'connecting' || st === 'error') {
        $('lobbyTitle').textContent = st === 'connecting' ? 'CONNECTING...' : 'UH-OH!';
        $('lobbySub').textContent = '';
        $('lobbyMsg').innerHTML = st === 'connecting'
          ? '<div class="spinner">🏎️</div><p>Looking for the race track...</p>'
          : `<div class="big-emo">🙈</div><p>${esc(this.err)}</p>${Online && Online.available ? '<button class="btn go big default" data-nav id="lobbyRetry">↻ TRY AGAIN</button>' : ''}`;
        const r = $('lobbyRetry');
        if (r) { r.addEventListener('click', () => { click(); this.connect(); }); navSel(r); }
        return;
      }
      if (!room) { $('lobbyTitle').textContent = 'CONNECTING...'; return; }
      this.renderRoom(room);
    },
    who(room, driverId) {
      // racing: the karts list says who drives; starting: the players' picks
      const k = (room.karts || []).find((x) => x.driverId === driverId);
      if (k && k.playerId) return { id: k.playerId, name: k.name || '???' };
      const p = (room.players || []).find((x) => x.driverId === driverId);
      return p ? { id: p.id, name: p.name } : null;
    },
    secondsLeft(room) {
      if (room.startsIn == null) return null;
      const s0 = room.startsIn > 100 ? room.startsIn / 1000 : room.startsIn;
      return Math.max(0, Math.ceil(s0 - (performance.now() - this.countAt) / 1000));
    },
    renderRoom(room) {
      const ph = room.phase;
      const track = room.trackId ? LK.tracks.find((t) => t.id === room.trackId) : null;
      const key = ph + ':' + (room.trackId || '') + ':' + (room.raceId || '');
      const grid = $('lobbyGrid');
      const titles = { lobby: 'PICK A TRACK TO START A RACE!', starting: 'PICK YOUR KART!', racing: 'RACE IN PROGRESS! JUMP IN:', results: 'RACE OVER!' };
      $('lobbyTitle').textContent = titles[ph] || ph.toUpperCase();
      $('lobbySub').innerHTML = track && ph !== 'lobby' ? `🏁 ${esc(track.name)}` : 'Everyone races together!';
      $('screenLobby').dataset.phase = ph;
      if (key !== this.built) {
        this.built = key;
        grid.className = 'lobby-grid ' + ph;
        if (ph === 'lobby') {
          UI.buildTrackCards(grid, (i, t) => { click(); Online.chooseTrack(t.id); });
        } else if (ph === 'starting' || ph === 'racing') {
          grid.innerHTML = '';
          for (const d of LK.DRIVERS) {
            const b = document.createElement('button');
            b.className = 'card lk';
            b.dataset.nav = ''; b.dataset.key = 'd:' + d.id; b._onNav = () => {};
            b.style.setProperty('--dc', UI.lightColor(d));
            b.innerHTML = `${UI.thumbImg(d)}<span class="cn">${UI.emoji(d)} ${esc(d.name)}</span><span class="who"></span>${UI.powerBadge(d.signature, true)}`;
            b.addEventListener('click', () => {
              if (b.classList.contains('taken')) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); return; }
              click(); Online.pick(d.id);
            });
            grid.appendChild(b);
          }
        } else if (ph === 'results') {
          grid.innerHTML = '<ol class="lobby-res"></ol>';
        }
        navDefault();
      }
      // live labels
      if (ph === 'starting' || ph === 'racing') {
        const myD = Online.myDriver();
        for (const b of grid.children) {
          const id = b.dataset.key.slice(2), w = this.who(room, id);
          const mine = myD === id || (w && w.id === Online.me);
          const taken = !!w && !mine;
          b.classList.toggle('mine', mine);
          b.classList.toggle('taken', taken);
          b.querySelector('.who').textContent = mine ? '⭐ YOU' : w ? w.name : ph === 'racing' ? '🤖 AI · TAP!' : 'FREE';
        }
      }
      if (ph === 'results') {
        const ol = grid.querySelector('.lobby-res');
        const res = this.results;
        ol.innerHTML = res ? res.slice(0, 8).map((r) => {
          const d = LK.charById(r.driverId), n = this.resultNames[r.driverId];
          return `<li class="${n === '__me' ? 'me' : ''}"><span class="pl">${LK.ordinal(r.place)}</span><span class="chip" style="background:${UI.lightColor(d)}"></span><span class="nm">${UI.emoji(d)} ${esc(d.name)} <small>${n === '__me' ? 'YOU' : esc(n || 'AI')}</small></span><span class="tm">${r.estimated ? '~' : ''}${LK.fmtTime(r.time)}</span></li>`;
        }).join('') : '<li class="none">Waiting for the results...</li>';
      }
      this.renderCount(room);
      // who is here
      $('lobbyPlayers').innerHTML = (room.players || []).map((p) => {
        const d = p.driverId ? LK.charById(p.driverId) : null;
        return `<span class="pchip${p.id === Online.me ? ' me' : ''}" ${d ? `style="--dc:${UI.lightColor(d)}"` : ''}>${d ? UI.emoji(d) : '🙂'} ${esc(p.name)}</span>`;
      }).join('') + `<span class="ping">${Online.ping ? Online.ping + ' ms' : ''}</span>`;
    },
    renderCount(room) {
      const el = $('lobbyCount');
      const s = this.secondsLeft(room);
      const show = s != null && (room.phase === 'starting' || room.phase === 'results');
      el.classList.toggle('hidden', !show);
      if (!show) return;
      const txt = room.phase === 'starting' ? String(s) : 'NEXT RACE IN ' + s;
      if (el.dataset.v !== txt) {
        el.dataset.v = txt;
        el.innerHTML = room.phase === 'starting' ? `<b>${s}</b><small>GET READY!</small>` : `<small>${txt}</small>`;
        el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
        if (room.phase === 'starting' && s <= 3 && s > 0) Sfx.count();
      }
    },
  };
  M.Lobby = Lobby;
  $('nameGo').addEventListener('click', () => Lobby.submitName());
  $('lobbyBack').addEventListener('click', () => { click(); Lobby.back(); });
  $('lobbyRename').addEventListener('click', () => { click(); Lobby.rename(); });
  $('nameInput').addEventListener('input', (e) => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10); if (v !== e.target.value) e.target.value = v; });
  if (Online) {
    Online.on('room', (room) => {
      Lobby.countAt = performance.now();
      if (Lobby.state === 'connecting') Lobby.state = 'room';
      if (Lobby.state === 'room') Lobby.render();
    });
    Online.on('results', (m) => {
      Lobby.results = (m && m.results) || null;
      Lobby.resultNames = {};
      const room = Online.room || {};
      for (const k of room.karts || []) if (k.name) Lobby.resultNames[k.driverId] = k.playerId === Online.me ? '__me' : k.name;
      Lobby.render();
    });
    Online.on('close', () => {
      Lobby.built = '';
      if (Lobby.state === 'room' || Lobby.state === 'connecting') { Lobby.state = 'error'; Lobby.err = 'CONNECTION LOST'; }
      Lobby.render();
    });
  }
  setInterval(() => { if (M.screen === 'lobby' && Lobby.state === 'room' && Online.room) Lobby.renderCount(Online.room); }, 200);

  // ================================================================ start
  M.show(qs.get('online') && Online && Online.available ? 'lobby' : 'title');
  LK.Menu = M;
  // ?track=<id> (the track editor's TEST DRIVE): straight into a solo race on that track with the last driver
  const testTrack = LK.tracks.findIndex((t) => t.id === (qs.get('track') || qs.get('t')));
  if (testTrack >= 0) { M.trackIdx = testTrack; addEventListener('load', () => M.startSolo()); }
})(window.LK);

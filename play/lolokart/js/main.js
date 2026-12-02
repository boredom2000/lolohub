// Game flow + rendering: driver select -> track select -> race -> results.
'use strict';
(function (LK) {
  const UI = LK.UI, $ = UI.$, Input = LK.Input, Sfx = LK.Sfx;
  Input.init();

  // ---------------------------------------------------------------- renderer
  const renderer = new THREE.WebGLRenderer({ antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  $('game').appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 2000);
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------- state
  // Menus (title, driver/track select, online lobby, results, podium scene, menu keys) live in Menu/flow.js = LK.Menu.
  const S = {
    screen: 'menu', setup: null,
    race: null, world: null, worldScene: null, karts3d: [], controllers: [], me: null,
    acc: 0, paused: false, finishT: 0, resultsShown: false, camYaw: 0, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(),
    shake: 0, clock: 0,
  };

  // 'race' = race view; anything else is a LK.Menu screen ('title', 'driver', 'track', 'lobby')
  function setScreen(name) {
    S.screen = name === 'race' ? 'race' : 'menu';
    if (name === 'race') LK.Menu.hide(); else LK.Menu.show(name);
  }

  // ---------------------------------------------------------------- race lifecycle
  function disposeWorld() {
    if (!S.worldScene) return;
    S.worldScene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); if (!m.isMeshToonMaterial) m.dispose(); });
    });
    S.worldScene = null; S.world = null;
  }

  // setup = { trackId, laps, seed, entrants } (built by LK.Menu.startSolo); no setup = restart the last one
  function startRace(setup) {
    Sfx.unlock();
    disposeWorld();
    setup = setup || Object.assign({}, S.setup, { seed: (Date.now() & 0xffffff) || 1 });
    S.setup = setup;
    const race = new LK.Race(setup);
    S.race = race;
    S.controllers = race.karts.map((k, i) => {
      if (k.kind === 'local') return new LK.LocalController(Input);
      if (k.kind === 'remote') return LK.Net.remote(k.playerId);
      return new LK.AIController(race, k, 0.985 - i * 0.011);
    });
    S.me = race.karts.find((k) => k.kind === 'local');

    const scene = new THREE.Scene();
    S.worldScene = scene;
    S.world = LK.buildWorld(race.track, scene);
    S.karts3d = race.karts.map((k) => {
      const d = LK.DRIVERS.find((x) => x.id === k.driverId);
      const m = LK.buildKart(d);
      const sh = LK.blobShadow(3 * (d.size || 1));
      scene.add(m); scene.add(sh);
      return { m, sh, d, spin: 0, flip: 0, scale: 1 };
    });
    S.fx = LK.FX ? new LK.FX(scene, race) : null; // coins, boxes, powers, particles
    if (S.fx) S.fx.meId = S.me.id;
    if (S.speedfx) S.speedfx.dispose();
    S.speedfx = LK.SpeedFX ? new LK.SpeedFX(scene) : null; // speed lines, wind streaks, rumble, hit flash
    S.hitstop = 0;
    S.rollTick = 0;
    UI.initMinimap(race.track);
    UI.lastPos = 0;
    UI.clearBanner();
    S.acc = 0; S.paused = false; S.finishT = 0; S.resultsShown = false;
    S.camYaw = S.me.yaw;
    S.camPos.set(S.me.x, S.me.y + 30, S.me.z);
    Input.reset();
    setScreen('race');
    $('pauseModal').classList.add('hidden');
    $('quitModal').classList.add('hidden');
  }

  // stop the race and free it (the menu decides where to go next)
  function quitRace() {
    S.race = null; S.online = null;
    if (S.speedfx) { S.speedfx.dispose(); S.speedfx = null; }
    disposeWorld();
    Sfx.engine(0, 1, 0, false);
    $('pauseModal').classList.add('hidden');
    $('quitModal').classList.add('hidden');
    S.screen = 'menu';
  }
  function quitToTracks() {
    if (S.online) { LK.Online.leave(); quitRace(); LK.Menu.show('lobby'); return; }
    quitRace(); LK.Menu.afterRace();
  }

  function setPaused(p) {
    if (!S.race) return;
    S.paused = p && !S.online; // online races never stop: the menu shows, the kart rolls on
    $('pRestart').classList.toggle('hidden', !!S.online);
    $('pauseModal').classList.toggle('hidden', !p);
    if (p) Sfx.engine(0, 1, 0, false);
  }
  $('pauseBtn').addEventListener('click', () => setPaused(true));
  $('pResume').addEventListener('click', () => setPaused(false));
  $('pRestart').addEventListener('click', () => startRace());
  $('pQuit').addEventListener('click', quitToTracks);
  // results buttons (+ the loloAd break before a new solo race) are wired in Menu/flow.js

  // hub + full screen + mute
  function goHub() { location.href = '../../'; }
  $('hubBtn').addEventListener('click', () => {
    if (S.screen === 'race' && S.race && !S.resultsShown) { $('quitModal').classList.remove('hidden'); S.paused = true; Sfx.engine(0, 1, 0, false); }
    else goHub();
  });
  $('quitNo').addEventListener('click', () => { $('quitModal').classList.add('hidden'); S.paused = !$('pauseModal').classList.contains('hidden'); });
  $('quitYes').addEventListener('click', goHub);
  {
    const fsBtn = $('fsBtn');
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) fsBtn.style.display = 'none';
    fsBtn.addEventListener('click', () => {
      const de = document.documentElement;
      const p = fsEl() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (de.requestFullscreen || de.webkitRequestFullscreen).call(de);
      if (p && p.catch) p.catch(() => {});
    });
    const fsSync = () => { fsBtn.classList.toggle('on', !!fsEl()); fsBtn.title = fsEl() ? 'Exit full screen' : 'Full screen'; };
    document.addEventListener('fullscreenchange', fsSync);
    document.addEventListener('webkitfullscreenchange', fsSync);
  }
  const muteSync = () => { $('muteBtn').classList.toggle('off', Sfx.muted); $('muteBtn').innerHTML = Sfx.muted ? '&#x1F507;' : '&#x1F50A;'; };
  $('muteBtn').addEventListener('click', () => { Sfx.unlock(); Sfx.setMuted(!Sfx.muted); muteSync(); });
  muteSync();
  addEventListener('pointerdown', () => Sfx.unlock(), { once: true });

  // race keys (menu + overlay navigation, incl. Enter on the results, is in Menu/flow.js)
  addEventListener('keydown', (e) => {
    Sfx.unlock();
    if (S.screen === 'race') {
      if (S.resultsShown) {
        // results overlay: LK.Menu handles the keys
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!$('quitModal').classList.contains('hidden')) { $('quitModal').classList.add('hidden'); S.paused = false; }
        else setPaused(!S.paused);
      } else if (e.code === 'KeyR' && S.me && S.me.respawnT <= 0 && S.race.phase !== 'countdown') {
        if (S.online) LK.Online.respawn();
        LK.respawnKart(S.me, S.race.track, S.race.events);
      }
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.screen === 'race' && !S.resultsShown) setPaused(true); });

  // ---------------------------------------------------------------- race events -> sound / HUD
  function handleEvents() {
    const me = S.me;
    for (const e of S.online ? onlineEvents() : S.race.drainEvents()) {
      const mine = e.id === me.id || e.a === me.id || e.b === me.id;
      UI.raceEvent(e, me); // HUD banners for powers (BOING!, SPLAT!, BLOCKED!...)
      switch (e.type) {
        case 'count': UI.countdown(String(e.n)); Sfx.count(); break;
        case 'go': UI.countdown('GO!', true); Sfx.go(); break;
        case 'lap':
          if (mine) {
            if (e.lap === S.race.laps) UI.banner('FINAL LAP!'); else UI.banner('LAP ' + e.lap);
            Sfx.lap();
          }
          break;
        case 'finish':
          if (mine) {
            UI.banner('FINISH! ' + LK.ordinal(e.place).toUpperCase(), true);
            Sfx.finish();
            S.finishT = 3.8;
            // the computer drives your kart for the victory lap
            S.controllers[me.id] = new LK.AIController(S.race, me, 0.9);
            const best = LK.store.get('best.' + S.race.track.def.id, null);
            if (!best || me.finishTime < best) LK.store.set('best.' + S.race.track.def.id, me.finishTime);
          }
          break;
        case 'bump':
          if (mine) {
            Sfx.bump(e.power); S.shake = Math.max(S.shake, Math.min(0.8, e.power * 0.06));
            if (e.power > 6) { impact(Math.min(0.5, e.power * 0.03), '255,240,180', 0.04); }
          } else soundNear(e.a, () => Sfx.bump(e.power), 0.5);
          break;
        case 'wall': if (mine) { Sfx.wall(); S.shake = Math.max(S.shake, e.power > 12 ? 0.35 : 0.15); } break;
        case 'boost': if (mine) Sfx.boost(); break;
        case 'land': if (mine) { Sfx.land(); S.shake = Math.max(S.shake, Math.min(0.4, e.power * 0.02)); } break;
        case 'respawn': if (mine) Sfx.respawn(); break;
        // ---- coins, boxes, powers (others' sounds play quieter with distance)
        case 'coin': if (mine) Sfx.coin(e.n); break;
        case 'box': if (mine) Sfx.box(); else soundNear(e.id, () => Sfx.box(), 0.35); break;
        case 'item': if (mine) Sfx.item(); break;
        case 'use':
          if (mine) Sfx.use(e.power); else soundNear(e.id, () => Sfx.use(e.power), 0.6);
          if (e.power === 'honk' && !mine && near(e.id) < 14) S.shake = Math.max(S.shake, 0.5);
          if (e.power === 'turbo' && mine) S.shake = Math.max(S.shake, 0.2);
          break;
        case 'hit':
          if (mine) {
            Sfx.hit(e.kind); if (e.drop) Sfx.drop(e.drop); S.shake = Math.max(S.shake, e.kind === 'flip' ? 0.9 : 0.7);
            impact(0.6, e.power === 'goo' ? '150,255,90' : e.kind === 'shrink' ? '255,243,90' : '255,255,255', 0.09);
          } else if (e.by === me.id) { Sfx.near(0.8, () => Sfx.hit(e.kind)); impact(0.18, '255,232,26', 0.05); }
          else soundNear(e.id, () => Sfx.hit(e.kind), 0.5);
          break;
        case 'shield': if (mine || e.by === me.id) Sfx.shield(); else soundNear(e.id, () => Sfx.shield(), 0.5); break;
        case 'poof': Sfx.near(0.4, () => Sfx.poof()); break;
      }
      if (S.fx) S.fx.event(e);
    }
  }
  // my kart got hit / hit someone: screen flash + a tiny freeze of the action (solo only: online never waits)
  function impact(strength, rgb, stop) {
    if (S.speedfx) S.speedfx.flash(rgb, strength);
    if (!S.online) S.hitstop = Math.max(S.hitstop || 0, stop || 0);
  }
  // distance (m) from my kart to kart `id`
  function near(id) { const k = S.race.karts[id], m = S.me; return k ? Math.hypot(k.x - m.x, k.z - m.z) : 999; }
  function soundNear(id, fn, maxVol) {
    const d = near(id);
    if (d < 45) Sfx.near(maxVol * (1 - d / 45), fn);
  }

  // ---------------------------------------------------------------- per-frame kart visuals
  const tmpP = {};
  function syncKart(k, v, dt) {
    const tr = S.race.track, m = v.m, ud = m.userData;
    const s = tr.s[k.idx];
    m.position.set(k.x, k.y, k.z);
    m.rotation.y = k.yaw;
    if (v.ox || v.oy || v.oz) { // online: ease out the jump when a server snapshot moved this kart
      const f = Math.exp(-12 * dt);
      v.ox *= f; v.oy *= f; v.oz *= f;
      m.position.x += v.ox; m.position.y += v.oy; m.position.z += v.oz;
    }
    const along = Math.sin(k.yaw) * s.tx + Math.cos(k.yaw) * s.tz;
    let pitch, roll;
    if (k.grounded) {
      // the paths of a fork climb on their own
      const climb = s.lift ? (tr.liftOf(tr.at(k.idx + 1), k.lat) - tr.liftOf(s, k.lat)) / tr.spacing : 0;
      pitch = -Math.atan((s.slope + climb) * along);
      roll = Math.abs(k.lat) <= s.hw ? -Math.atan(s.sb * along) : 0;
    } else {
      pitch = LK.clamp(-k.vy * 0.025, -0.5, 0.5);
      roll = 0;
    }
    ud.tilt.rotation.x = LK.damp(ud.tilt.rotation.x, pitch, 12, dt);
    ud.tilt.rotation.z = LK.damp(ud.tilt.rotation.z, roll + k.steerVis * -0.05 * Math.min(1, Math.abs(k.fs) / 20), 10, dt);
    // squash on landing, wobble on bumps, idle engine shiver
    let sq = k.landT > 0 ? 1 - Math.sin((k.landT / 0.25) * Math.PI) * 0.25 : 1;
    if (k.flatT > 0) sq = 0.3 + Math.max(0, 0.35 - k.flatT) * 2; // flattened pancake, pops back at the end
    else if (k.shrinkT > 0) sq *= 0.85 + Math.sin(S.clock * 14) * 0.05;
    ud.body.scale.set(2 - sq * (k.flatT > 0 ? 0.6 : 1), sq, 2 - sq * (k.flatT > 0 ? 0.6 : 1));
    ud.body.rotation.z = k.bumpT > 0 ? Math.sin(k.bumpT * 40) * 0.12 : 0;
    ud.body.position.y = Math.sin(S.clock * 40 + k.id) * 0.02 * (1 - Math.min(1, Math.abs(k.fs) / 10));
    // spin-out: whirl around, then settle on the nearest full turn
    const TAU = Math.PI * 2;
    if (k.spinT > 0) v.spin += dt * 14 * Math.min(1, k.spinT * 2 + 0.3);
    else v.spin = LK.damp(v.spin, Math.round(v.spin / TAU) * TAU, 10, dt);
    ud.body.rotation.y = v.spin;
    // boing flip: one backflip in the air
    if (k.flipT > 0) {
      const f = 1 - k.flipT / LK.Powers.T.flip;
      const a = -f * TAU, c = 0.8 * (v.d.size || 1); // turn around the kart's middle, not its wheels
      ud.body.rotation.x = a;
      ud.body.position.y += Math.sin(f * Math.PI) * 1.4 + c * (1 - Math.cos(a));
      ud.body.position.z = -c * Math.sin(a);
    } else { ud.body.rotation.x = 0; ud.body.position.z = 0; }
    // zap: the whole kart shrinks (springy)
    v.scale = LK.damp(v.scale, k.shrinkT > 0 ? 0.55 : 1, 9, dt);
    m.scale.setScalar(v.scale);
    // ghost: see-through + floaty wobble
    if (LK.FX) LK.FX.setGhost(m, k.ghostT > 0);
    if (k.ghostT > 0) ud.body.position.y += 0.25 + Math.sin(S.clock * 5 + k.id) * 0.15;
    for (const fn of ud.anim || []) fn(S.clock, dt, k);
    for (const w of ud.wheels) {
      w.spin.rotation.x += (k.fs * dt) / w.r;
      if (w.front) w.pivot.rotation.y = -k.steerVis * 0.45;
    }
    const boosting = k.boostT > 0;
    const big = k.turboT > 0 ? 1.7 : 1; // turbo pepper: huge flames
    for (const f of ud.flames) {
      f.visible = boosting;
      if (boosting) f.scale.set(big, (0.8 + Math.random() * 0.5) * big, big);
    }
    if (ud.head) ud.head.rotation.y = LK.damp(ud.head.rotation.y, -k.steerVis * 0.4, 8, dt);
    // respawn: blink and drop in from above
    if (k.respawnT > 0) {
      m.visible = Math.floor(k.respawnT * 12) % 2 === 0;
      m.position.y += k.respawnT * 4;
    } else m.visible = true;
    // blob shadow on the road below
    const p = tr.project(k.x, k.y, k.z, k.idx, tmpP);
    const g = tr.groundAt(p);
    if (g != null && k.y - g < 25) {
      v.sh.visible = true;
      v.sh.position.set(k.x, g + 0.08, k.z);
      v.sh.rotation.z = k.yaw;
      const hgt = Math.max(0, k.y - g);
      v.sh.material.opacity = 1 / (1 + hgt * 0.25);
      v.sh.scale.setScalar(1 + hgt * 0.05);
    } else v.sh.visible = false;
  }

  // ---------------------------------------------------------------- camera
  function updateCamera(dt) {
    const k = S.me, race = S.race;
    let yawTarget = k.yaw;
    // during the countdown swing around from the front
    const big = ((S.karts3d[k.id].d.size || 1) - 1) * 3.5;
    let dist = 8.4 + big, height = 3.6 + big * 0.6;
    if (race.phase === 'countdown') {
      const f = LK.clamp(race.countdown / 3.6, 0, 1);
      yawTarget += f * f * Math.PI;
      dist += f * 4; height += f * 2;
    }
    if (k.finished) { S.orbit = (S.orbit || 0) + dt * 0.5; yawTarget = k.yaw + Math.PI * 0.75 + S.orbit; dist = 9; height = 3.5; }
    if (race.phase === 'countdown' || k.finished) S.camYaw = yawTarget;
    else {
      let d = LK.wrapAngle(yawTarget - S.camYaw);
      S.camYaw += d * (1 - Math.exp(-7 * dt));
    }
    const boost = k.boostT > 0 ? 1 : 0;
    dist += boost * 1.2;
    const fx = Math.sin(S.camYaw), fz = Math.cos(S.camYaw);
    const tx = k.x - fx * dist, tz = k.z - fz * dist, ty = k.y + height;
    S.camPos.x = LK.damp(S.camPos.x, tx, 14, dt);
    S.camPos.z = LK.damp(S.camPos.z, tz, 14, dt);
    S.camPos.y = LK.damp(S.camPos.y, ty, 6, dt);
    S.camLook.set(k.x + fx * 4, k.y + 1.3, k.z + fz * 4);
    camera.position.copy(S.camPos);
    if (S.shake > 0) {
      S.shake = Math.max(0, S.shake - dt * 1.8);
      camera.position.x += (Math.random() - 0.5) * S.shake;
      camera.position.y += (Math.random() - 0.5) * S.shake;
    }
    camera.lookAt(S.camLook);
    const fov = 68 + Math.min(1, Math.abs(k.fs) / 35) * 6 + boost * 8;
    camera.fov = LK.damp(camera.fov, fov, 5, dt);
    camera.far = 2000;
    camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- main loop
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    S.clock += dt;
    Input.update(dt);

    if (S.screen === 'race' && S.race) {
      const race = S.race;
      if (!S.paused) {
        if (S.hitstop > 0) S.hitstop -= dt; // impact freeze: the sim waits a few frames, the view keeps shaking
        else S.acc += dt;
        let steps = 0;
        while (S.acc >= LK.SIM_DT && steps < 5) {
          const inputs = S.controllers.map((c) => c.read());
          if (S.online) LK.Online.sendInput(inputs[S.me.id]); else LK.Net.sendInput(race.tick, inputs[S.me.id]);
          race.step(inputs);
          S.acc -= LK.SIM_DT;
          steps++;
        }
        if (steps === 5) S.acc = 0;
        handleEvents();
        if (S.finishT > 0) {
          S.finishT -= dt;
          if (S.finishT <= 0 && !S.resultsShown) { S.resultsShown = true; UI.clearBanner(); LK.Menu.raceOver(race, S.me.id); }
        }
      }
      for (const t of S.world.userData.tick) t(S.clock, dt);
      if (S.world.userData.sky) S.world.userData.sky.position.copy(camera.position);
      if (race.track.padTex) race.track.padTex.offset.y = -S.clock * 2;
      race.karts.forEach((k, i) => syncKart(k, S.karts3d[i], dt));
      updateCamera(dt);
      if (S.speedfx) S.speedfx.update(S.paused ? 0 : dt, S.clock, S.me, LK.driverStats(S.karts3d[S.me.id].d).maxSpeed, camera);
      if (S.fx) S.fx.update(dt, S.clock, camera);
      // item roulette: tick-tick-tick, slowing down
      if (S.me.itemRoll > 0 && !S.paused) {
        S.rollTick -= dt;
        if (S.rollTick <= 0) { Sfx.tick(S.rollN = (S.rollN || 0) + 1); S.rollTick = 0.05 + (1 - S.me.itemRoll / LK.Powers.T.roll) * 0.12; }
      } else S.rollTick = 0;
      UI.hud(race, S.me);
      const st = LK.driverStats(S.karts3d[S.me.id].d);
      Sfx.engine(S.me.fs, st.maxSpeed, S.paused ? 0 : Input.state.throttle, !S.paused && !S.resultsShown);
      renderer.render(S.worldScene, camera);
    } else {
      LK.Menu.render(dt, renderer, camera); // menu: the spinning podium scene
    }
  }
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------- online races (server-authoritative)
  // The kart server simulates the race. We run the same simulation here so motion stays smooth between server
  // snapshots (~20/s): the other karts are predicted by an AI that never uses items, and each snapshot replaces
  // the whole race state. My own kart keeps its local prediction unless it is a few metres off. Sounds and effects
  // come from the server's events, except the physical ones of my own kart (instant feedback, predicted locally).
  const LOCAL_FX = new Set(['wall', 'land', 'boost', 'bump']);
  const MY_FIELDS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'idx', 't', 'lat', 'grounded', 'airTime', 'fs', 'steerVis', 'stuckT', 'wrongWayT', 'offroad'];
  class PredictController {
    constructor(race, k) { this.ai = new LK.AIController(race, k, 1); this.o = { throttle: 0, brake: 0, steer: 0, item: false }; }
    read() { const i = this.ai.read(); this.o.throttle = i.throttle; this.o.brake = i.brake; this.o.steer = i.steer; return this.o; }
  }
  // m = the server's 'start' message: { setup, raceId, snapshot|null, driverId }
  function startOnline(m) {
    const setup = Object.assign({}, m.setup, {
      entrants: m.setup.entrants.map((e) => Object.assign({}, e, { kind: e.driverId === m.driverId ? 'local' : 'remote' })),
    });
    startRace(setup);
    const race = S.race;
    S.online = { raceId: m.raceId, queue: [] };
    S.controllers = race.karts.map((k) => (k === S.me ? new LK.LocalController(Input) : new PredictController(race, k)));
    if (m.snapshot) { onSnap({ snapshot: m.snapshot, events: [] }); S.camYaw = S.me.yaw; S.camPos.set(S.me.x, S.me.y + 6, S.me.z); }
  }
  function onSnap(m) {
    if (!S.online || !S.race) return;
    const race = S.race, me = S.me;
    const mine = {};
    for (const f of MY_FIELDS) mine[f] = me[f];
    const wasRespawning = me.respawnT > 0;
    const before = race.karts.map((k) => [k.x, k.y, k.z]);
    race.applySnapshot(m.snapshot);
    const err = Math.hypot(mine.x - me.x, mine.y - me.y, mine.z - me.z);
    if (err < 5 && !wasRespawning && !(me.respawnT > 0)) {
      const sx = me.x, sy = me.y, sz = me.z;
      for (const f of MY_FIELDS) me[f] = mine[f];
      // drift slowly toward the server so small errors never build up
      me.x += (sx - me.x) * 0.08; me.y += (sy - me.y) * 0.08; me.z += (sz - me.z) * 0.08;
    }
    race.karts.forEach((k, i) => {
      const v = S.karts3d[i];
      const dx = before[i][0] - k.x, dy = before[i][1] - k.y, dz = before[i][2] - k.z;
      if (Math.hypot(dx, dy, dz) > 8) { v.ox = v.oy = v.oz = 0; return; } // teleport (respawn): no easing
      v.ox = (v.ox || 0) + dx; v.oy = (v.oy || 0) + dy; v.oz = (v.oz || 0) + dz;
    });
    if (m.events && m.events.length) S.online.queue.push(...m.events);
  }
  function onlineEvents() {
    const meId = S.me.id;
    const local = S.race.drainEvents().filter((e) => LOCAL_FX.has(e.type) && (e.id === meId || e.a === meId || e.b === meId));
    const server = S.online.queue.filter((e) => !(LOCAL_FX.has(e.type) && (e.id === meId || e.a === meId || e.b === meId)));
    S.online.queue = [];
    return local.concat(server);
  }
  if (LK.Online) {
    LK.Online.on('start', startOnline);
    LK.Online.on('snap', onSnap);
    LK.Online.on('results', () => {
      if (!S.online) return;
      S.online.over = true;
      if (!S.resultsShown) { quitRace(); LK.Menu.show('lobby'); } // the lobby shows the results
    });
    LK.Online.on('close', () => { if (S.online) { quitRace(); LK.Menu.show('lobby'); } });
  }

  // what the menu needs from the race (Menu/flow.js)
  LK.Game = {
    renderer, camera,
    get online() { return !!S.online; }, // results "continue" in an online race: go back to LK.Menu.show('lobby')
    startOnline,        // started by LK.Online 'start' (no need to call it from the menu)
    startRace,          // startRace(setup) solo; startRace() = restart the last setup
    quitRace,           // stop + free the race; then call LK.Menu.show(...)
    get racing() { return S.screen === 'race' && !!S.race; },
    get resultsShown() { return S.resultsShown; },
  };

  // handy for debugging from the console
  LK.debug = { S, startRace, renderer };
})(window.LK);

// Coins, item boxes and the 8 wacky powers. Simulation only: deterministic (fixed step, race.rng), no DOM,
// loads in Node. Race calls: initRace(race) once, initKart(k) per kart, then each racing tick
//   preStep(race, inputs)  timers, roulette, item press edge -> use
//   (physics: LK.stepKart reads LK.Powers.speedFactor / accelBonus and the kart fields below)
//   (physics: LK.collideKarts skips ghosts, shrunk karts are light and get flattened)
//   postStep(race)         coin / box pickups, flying + dropped objects, hits
//
// Kart fields (all plain numbers / strings, in race.snapshot()):
//   coins 0..10 held (+1.2% top speed each)   item: power id | null   itemRoll: s left of the roulette (> 0 = spinning)
//   spinT flipT flatT shrinkT shieldT ghostT magnetT turboT: s left of each state   kickT: coin kick
//   safeT: no new hits (after a hit)   recoverT: extra accel after a hit   honkT: honk ring visual   useT: just used
//   coinsGot / itemsUsed / hitsTaken / hitsGiven: race totals (results screen)   itemHeld: last input.item (edge)
// Race fields: race.coinT[i] / race.boxT[i] = s until that coin / box is back (0 = there),
//   spots in race.track.coinSpots / boxSpots; race.objs = flying / dropped objects:
//   { n: serial, t: 'goo'|'boing', x, y, z, i, lat, life, own: kart id, arm (goo), p, tgt (boing) }
//
// Events pushed to race.events:
//   coin   { id, c: coin index, n: coins now }           box   { id, b: box index, got: true if a roulette started }
//   item   { id, power }   roulette ended                use   { id, power, n: victims (zap/honk) }
//   hit    { id, by, power, kind: 'spin'|'flip'|'shrink'|'flat', drop: coins lost }
//   shield { id, by, power }   the bubble popped and blocked a hit
//   poof   { power, x, y, z }  a goo / glove vanished without hitting anyone
'use strict';
(function (LK) {
  const IDS = ['turbo', 'goo', 'boing', 'bubble', 'zap', 'magnet', 'ghost', 'honk'];
  LK.POWER_IDS = IDS;
  LK.POWERS = {
    turbo: { name: 'TURBO PEPPER', icon: '🌶️', color: '#ff4a1a' },
    goo: { name: 'GOO BLOB', icon: '🟢', color: '#4adf2a' },
    boing: { name: 'BOING GLOVE', icon: '🥊', color: '#ff2f4a' },
    bubble: { name: 'BUBBLE SHIELD', icon: '🫧', color: '#5ad8ff' },
    zap: { name: 'ZAP CLOUD', icon: '⚡', color: '#ffe81a' },
    magnet: { name: 'COIN MAGNET', icon: '🧲', color: '#ff2fd6' },
    ghost: { name: 'GHOST MODE', icon: '👻', color: '#c8b8ff' },
    honk: { name: 'MEGA HONK', icon: '📣', color: '#ffa21a' },
  };

  const T = {
    roll: 1.2, coinBack: 8, boxBack: 3,
    spin: 1.2, flip: 1.0, flat: 1.0, shrink: 4, shield: 8, ghost: 4, magnet: 6, turbo: 2.5, kick: 0.25,
    safe: 1.4, recover: 1.8, honk: 0.6,
    maxCoins: 10, coinPct: 0.012, drop: 3,
    coinR: 1.8, magnetR: 12, boxR: 2.4, gooR: 1.9, gloveR: 2.3, honkR: 10,
    gooLife: 25, gooArm: 0.7, gloveLife: 5, gloveSpeed: 52, maxObjs: 24,
  };

  // Position odds: weights at the front (place 1) and at the back (last); linear in between.
  const ODDS_FRONT = { turbo: 1, goo: 3, boing: 1.5, bubble: 3, zap: 0, magnet: 2, ghost: 1, honk: 2 };
  const ODDS_BACK = { turbo: 3, goo: 0.5, boing: 2, bubble: 0.7, zap: 2.2, magnet: 2, ghost: 2, honk: 1.2 };

  const KART_FIELDS = {
    coins: 0, item: null, itemRoll: 0, itemHeld: false,
    spinT: 0, flipT: 0, flatT: 0, shrinkT: 0, shieldT: 0, ghostT: 0, magnetT: 0, turboT: 0, kickT: 0,
    safeT: 0, recoverT: 0, honkT: 0, useT: 0,
    coinsGot: 0, itemsUsed: 0, hitsTaken: 0, hitsGiven: 0,
  };
  const TIMERS = ['spinT', 'flipT', 'flatT', 'shrinkT', 'shieldT', 'ghostT', 'magnetT', 'turboT', 'kickT', 'safeT', 'recoverT', 'honkT', 'useT'];

  const statsOf = (k) => LK.driverStats(LK.DRIVERS.find((d) => d.id === k.driverId));

  const P = {
    T, KART_FIELDS,

    initKart(k) { Object.assign(k, KART_FIELDS); },

    initRace(race) {
      const tr = race.track;
      race.coinT = tr.coinSpots.map(() => 0);
      race.boxT = tr.boxSpots.map(() => 0);
      race.objs = [];
      race.objSeq = 0;
    },

    // multiplier on top speed (physics), from coins and power states
    speedFactor(k) {
      let f = 1 + T.coinPct * Math.min(T.maxCoins, k.coins || 0);
      if (k.turboT > 0) f *= 1.1;
      if (k.kickT > 0) f *= 1.06;
      if (k.magnetT > 0) f *= 1.05;
      if (k.shrinkT > 0) f *= 0.8;
      if (k.spinT > 0 || k.flatT > 0) f *= 0.55;
      return f;
    },
    // extra acceleration (m/s²) while below top speed
    accelBonus(k) {
      let a = 0;
      if (k.kickT > 0) a += 10;
      if (k.turboT > 0) a += 12;
      if (k.recoverT > 0 && !(k.spinT > 0) && !(k.flatT > 0)) a += 16; // get back up to speed fast after a hit
      return a;
    },
    // bump mass for collideKarts
    mass(k, w) { return w * (k.shrinkT > 0 ? 0.45 : 1); },
    canSteer(k) { return !(k.spinT > 0 || k.flipT > 0 || k.flatT > 0); },

    // countdown: only remember the item button so holding it through GO does not fire
    watchInputs(race, inputs) {
      for (const k of race.karts) { const i = inputs[k.id]; k.itemHeld = !!(i && i.item); }
    },

    preStep(race, inputs) {
      const dt = LK.SIM_DT;
      for (const k of race.karts) {
        for (const f of TIMERS) if (k[f] > 0) { k[f] -= dt; if (k[f] < 0) k[f] = 0; }
        const inp = inputs[k.id];
        const held = !!(inp && inp.item);
        const press = held && !k.itemHeld;
        k.itemHeld = held;
        if (k.itemRoll > 0) {
          k.itemRoll -= dt;
          if (k.itemRoll <= 0) {
            k.itemRoll = 0;
            k.item = P.pick(race, k);
            race.events.push({ type: 'item', id: k.id, power: k.item });
          }
        }
        if (press && k.item && !k.finished && k.respawnT <= 0) P.use(race, k);
      }
    },

    // the roulette's result: position odds, the character's signature power x2
    pick(race, k) {
      const n = race.karts.length;
      const place = race.placeOf(k);
      const f = n > 1 ? (place - 1) / (n - 1) : 0.5;
      const sig = (LK.DRIVERS.find((d) => d.id === k.driverId) || {}).signature;
      let total = 0;
      const w = IDS.map((id) => {
        let v = ODDS_FRONT[id] + (ODDS_BACK[id] - ODDS_FRONT[id]) * f;
        if (id === sig) v *= 2;
        total += v;
        return v;
      });
      let r = race.rng() * total;
      for (let i = 0; i < IDS.length; i++) { r -= w[i]; if (r < 0) return IDS[i]; }
      return IDS[IDS.length - 1];
    },

    use(race, k) {
      const id = k.item, tr = race.track, ev = race.events;
      k.item = null; k.itemsUsed++; k.useT = 0.5;
      const e = { type: 'use', id: k.id, power: id };
      const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
      if (id === 'turbo') {
        k.boostT = Math.max(k.boostT, T.turbo); k.turboT = T.turbo;
      } else if (id === 'bubble') {
        k.shieldT = T.shield;
      } else if (id === 'magnet') {
        k.magnetT = T.magnet;
      } else if (id === 'ghost') {
        k.ghostT = T.ghost; k.spinT = 0; k.flatT = 0; k.shrinkT = 0;
      } else if (id === 'goo') {
        const x = k.x - fx * 3.4, z = k.z - fz * 3.4;
        const p = tr.project(x, k.y, z, k.idx, {});
        const g = tr.groundAt(p);
        P.addObj(race, { t: 'goo', x, y: g != null ? g : k.y, z, i: p.i, lat: p.lat, life: T.gooLife, own: k.id, arm: T.gooArm });
      } else if (id === 'boing') {
        let tgt = -1, best = Infinity;
        for (const o of race.karts) {
          const d = o.progress - k.progress;
          if (o !== k && !o.finished && d > 0 && d < best) { best = d; tgt = o.id; }
        }
        const o = P.addObj(race, { t: 'boing', p: k.progress + 2.5 / tr.spacing, lat: k.lat, life: T.gloveLife, own: k.id, tgt, x: k.x, y: k.y + 0.9, z: k.z, i: k.idx });
        P.placeGlove(race, o);
      } else if (id === 'zap') {
        let n = 0;
        for (const o of race.karts) {
          if (o !== k && !o.finished && o.progress > k.progress && P.hit(o, k, 'zap', 'shrink', ev)) n++;
        }
        e.n = n;
      } else if (id === 'honk') {
        let n = 0;
        k.honkT = T.honk;
        for (const o of race.karts) {
          if (o === k || o.respawnT > 0) continue;
          const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz);
          if (d > T.honkR || Math.abs(o.y - k.y) > 4) continue;
          if (o.ghostT > 0) continue;
          const push = 14 * (1 - d / T.honkR) + 4, nx = d > 0.01 ? dx / d : -fx, nz = d > 0.01 ? dz / d : -fz;
          o.vx += nx * push; o.vz += nz * push; o.bumpT = 0.3;
          if (P.hit(o, k, 'honk', 'spin', ev)) n++;
        }
        e.n = n;
      }
      ev.push(e);
    },

    // Every kind of hit goes through here. Returns true when it landed.
    hit(k, by, power, kind, ev) {
      if (k.finished || k.respawnT > 0 || k.ghostT > 0 || k.safeT > 0) return false;
      const byId = by && by.id != null ? by.id : by;
      if (k.shieldT > 0) {
        k.shieldT = 0; k.safeT = 0.6;
        ev.push({ type: 'shield', id: k.id, by: byId, power });
        return false;
      }
      let slow = 0.4;
      if (kind === 'spin') { k.spinT = T.spin; }
      else if (kind === 'flip') {
        k.flipT = T.flip; slow = 0.5;
        if (k.grounded) { k.grounded = false; k.vy = 7.5; k.airTime = 0; }
      } else if (kind === 'shrink') { k.shrinkT = T.shrink; slow = 0.75; }
      else if (kind === 'flat') { k.flatT = T.flat; k.shrinkT = Math.min(k.shrinkT, 1.2); }
      k.vx *= slow; k.vz *= slow; k.fs *= slow;
      k.safeT = kind === 'shrink' ? 0.25 : T.safe;
      k.recoverT = T.recover;
      const drop = Math.min(T.drop, k.coins);
      k.coins -= drop;
      k.hitsTaken++;
      if (by && by.hitsGiven != null && by !== k) by.hitsGiven++;
      ev.push({ type: 'hit', id: k.id, by: byId, power, kind, drop });
      return true;
    },

    addObj(race, o) {
      o.n = ++race.objSeq;
      race.objs.push(o);
      if (race.objs.length > T.maxObjs) {
        const j = race.objs.findIndex((x) => x.t === 'goo');
        race.objs.splice(j < 0 ? 0 : j, 1);
      }
      return o;
    },

    placeGlove(race, o) {
      const tr = race.track, N = tr.N;
      const fi = ((o.p % N) + N) % N, i = Math.floor(fi), f = fi - i;
      const a = tr.at(i), b = tr.at(i + 1);
      const lat = LK.clamp(o.lat, -a.hw, a.hw);
      o.x = a.x + (b.x - a.x) * f + a.rx * lat;
      o.z = a.z + (b.z - a.z) * f + a.rz * lat;
      o.y = a.y + (b.y - a.y) * f + lat * a.sb + tr.liftOf(a, lat) + 0.9;
      o.i = i;
    },

    postStep(race) {
      const dt = LK.SIM_DT, tr = race.track, ev = race.events, N = tr.N, sp = tr.spacing;
      const karts = race.karts;
      // coins
      const cs = tr.coinSpots;
      for (let c = 0; c < cs.length; c++) {
        if (race.coinT[c] > 0) { race.coinT[c] -= dt; if (race.coinT[c] < 0) race.coinT[c] = 0; continue; }
        const s = cs[c];
        for (const k of karts) {
          if (k.respawnT > 0) continue;
          const r = k.magnetT > 0 ? T.magnetR : T.coinR;
          let di = Math.abs(s.i - k.idx); if (di > N / 2) di = N - di;
          if (di * sp > r + 4) continue;
          const dx = s.x - k.x, dz = s.z - k.z, dy = s.gy - k.y;
          if (dy > 3.2 || dy < -3.2 || dx * dx + dz * dz > r * r) continue;
          race.coinT[c] = T.coinBack;
          if (k.coins < T.maxCoins) k.coins++;
          k.coinsGot++;
          k.kickT = T.kick;
          ev.push({ type: 'coin', id: k.id, c, n: k.coins });
          break;
        }
      }
      // item boxes
      const bs = tr.boxSpots;
      for (let b = 0; b < bs.length; b++) {
        if (race.boxT[b] > 0) { race.boxT[b] -= dt; if (race.boxT[b] < 0) race.boxT[b] = 0; continue; }
        const s = bs[b];
        for (const k of karts) {
          if (k.respawnT > 0) continue;
          let di = Math.abs(s.i - k.idx); if (di > N / 2) di = N - di;
          if (di * sp > T.boxR + 4) continue;
          const dx = s.x - k.x, dz = s.z - k.z, dy = s.gy - k.y;
          if (dy > 3.2 || dy < -3.2 || dx * dx + dz * dz > T.boxR * T.boxR) continue;
          race.boxT[b] = T.boxBack;
          const got = !k.item && !(k.itemRoll > 0) && !k.finished;
          if (got) k.itemRoll = T.roll;
          ev.push({ type: 'box', id: k.id, b, got });
          break;
        }
      }
      // objects
      const objs = race.objs;
      for (let j = objs.length - 1; j >= 0; j--) {
        const o = objs[j];
        o.life -= dt;
        let gone = false;
        if (o.t === 'goo') {
          if (o.arm > 0) o.arm -= dt;
          for (const k of karts) {
            if (k.respawnT > 0 || (k.id === o.own && o.arm > 0) || k.ghostT > 0) continue;
            const dx = o.x - k.x, dz = o.z - k.z;
            if (Math.abs(o.y - k.y) > 2.2 || dx * dx + dz * dz > T.gooR * T.gooR) continue;
            if (k.safeT > 0 && !(k.shieldT > 0)) continue; // just hit: drive over it, it stays
            P.hit(k, karts[o.own], 'goo', 'spin', ev);
            gone = true;
            break;
          }
        } else if (o.t === 'boing') {
          const tg = o.tgt >= 0 ? karts[o.tgt] : null;
          if (tg && !tg.finished && tg.respawnT <= 0) {
            o.lat = LK.damp(o.lat, tg.lat, 5, dt);
            // never slower than the target, so it always catches up
            o.p += Math.max(T.gloveSpeed, tg.fs + 12) * dt / sp;
          } else o.p += T.gloveSpeed * dt / sp;
          P.placeGlove(race, o);
          for (const k of karts) {
            if (k.id === o.own || k.respawnT > 0 || k.ghostT > 0 || k.finished) continue;
            const d = (k.progress - o.p) * sp;
            if (d < -2.5 || d > 2.5 || Math.abs(k.lat - o.lat) > T.gloveR || Math.abs(k.y + 0.9 - o.y) > 4) continue;
            if (k.safeT > 0 && !(k.shieldT > 0)) continue;
            P.hit(k, karts[o.own], 'boing', 'flip', ev);
            gone = true;
            break;
          }
          // flew past its target (it dodged or went ghost): look for the next one ahead
          if (!gone && tg && (o.p - tg.progress) * sp > 6) {
            let best = Infinity; o.tgt = -1;
            for (const k of karts) {
              const d = k.progress - o.p;
              if (k.id !== o.own && !k.finished && d > 0 && d < best) { best = d; o.tgt = k.id; }
            }
          }
        }
        if (gone) objs.splice(j, 1);
        else if (o.life <= 0) {
          objs.splice(j, 1);
          ev.push({ type: 'poof', power: o.t, x: o.x, y: o.y, z: o.z });
        }
      }
    },

    // ---- snapshot (plain JSON, full precision so a restored race continues exactly).
    // c / b = flat [index, seconds left, ...] of taken coins / boxes only; o = flying objects.
    snapshot(race) {
      const c = [], b = [];
      race.coinT.forEach((t, i) => { if (t > 0) c.push(i, t); });
      race.boxT.forEach((t, i) => { if (t > 0) b.push(i, t); });
      const o = race.objs.map((x) => Object.assign({}, x));
      return { c, b, o, s: race.objSeq };
    },
    applySnapshot(race, s) {
      if (!s) return;
      race.coinT.fill(0); race.boxT.fill(0);
      for (let i = 0; i + 1 < s.c.length; i += 2) if (s.c[i] < race.coinT.length) race.coinT[s.c[i]] = s.c[i + 1];
      for (let i = 0; i + 1 < s.b.length; i += 2) if (s.b[i] < race.boxT.length) race.boxT[s.b[i]] = s.b[i + 1];
      race.objs = s.o.map((x) => Object.assign({}, x));
      race.objSeq = s.s || 0;
    },
  };
  P.statsOf = statsOf;
  LK.Powers = P;
})(window.LK);

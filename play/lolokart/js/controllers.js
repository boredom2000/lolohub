// Controllers turn "something" into a kart input { throttle, brake, steer } once per sim tick.
//   LocalController  - this device's keyboard / touch (LK.Input)
//   AIController     - computer driver
//   RemoteController - latest input received from LK.Net for a remote human (future multiplayer)
'use strict';
(function (LK) {
  class LocalController {
    constructor(input) { this.input = input; }
    read() { return this.input.read(); }
  }

  class RemoteController {
    constructor(playerId) { this.playerId = playerId; this.last = Object.assign({}, LK.NO_INPUT); }
    push(input) { this.last = input; }      // called by LK.Net when a packet arrives
    read() { return this.last; }
  }

  class AIController {
    constructor(race, kart, skill) {
      this.race = race; this.k = kart;
      this.skill = skill;               // 0.9 .. 1.0 share of the class top speed
      this.seed = race.rng() * 100;
      this.lane = 0;
      this.reverseT = 0;
      this.holdT = 0;                   // how long the current item has been held
      this.wait = 1 + (this.seed % 1) * 2.5; // personal patience before using an item "just because"
      this.out = { throttle: 0, brake: 0, steer: 0, item: false };
    }

    read() {
      const r = this.race, k = this.k, tr = r.track, o = this.out;
      o.item = false;
      if (r.phase !== 'racing') { o.throttle = 0; o.brake = 0; o.steer = 0; return o; }
      const dt = LK.SIM_DT;
      if (k.item && !k.finished) {
        this.holdT += dt;
        // fire on a press edge: one tick down, then released by the reset above
        if (!k.itemHeld && this.wantItem(k.item)) { o.item = true; this.holdT = 0; }
      } else this.holdT = 0;
      // rubber band against the best human so races stay close
      const humans = r.karts.filter((x) => x.kind !== 'ai');
      let band = 0;
      if (humans.length && !k.finished) {
        const lead = Math.max(...humans.map((h) => h.progress));
        const gap = (k.progress - lead) * tr.spacing; // metres ahead of the human (+) or behind (-)
        band = LK.clamp(-gap / 900, -0.07, 0.07);
      }
      k.speedMul = this.skill + band;

      if (k.respawnT > 0) { o.throttle = 1; o.brake = 0; o.steer = 0; return o; }

      // stuck against something: back up a little
      if (this.reverseT > 0) {
        this.reverseT -= dt;
        // back off towards the middle of the path we are on
        const q = tr.s[k.idx], span = tr.isSplit(q) ? tr.laneSpan(q, tr.laneOf(q, k.lat)) : [0, 0];
        o.throttle = 0; o.brake = 1; o.steer = -Math.sign(k.lat - (span[0] + span[1]) / 2 || 1);
        return o;
      }
      if (k.stuckT > 1.2 && r.time > 3) { this.reverseT = 0.8; k.stuckT = 0; }
      // going nowhere (rocking against something): give up and respawn
      if (this.markP == null || k.progress > this.markP + 6 || r.time < 3) { this.markP = k.progress; this.markT = r.time; }
      const lost = r.time - this.markT > 6;
      if (k.wrongWayT > 2.5 || k.stuckT > 4 || lost) { this.markP = null; LK.respawnKart(k, tr, r.events); return o; }

      const fs = Math.max(0, k.fs);
      const s = tr.s[k.idx];
      // choose a lane: wander a bit, centre up near jumps, hunt boost pads
      let want = Math.sin(r.time * 0.23 + this.seed) * 0.55 * (1 - s.wide * 0.6);
      if (s.toGap < 90) want = 0;
      // go for coins (until 10) and item boxes (when the hand is empty)
      const pick = this.pickupLane(k, tr, r);
      if (pick != null) want = pick;
      for (const b of tr.boosts) {
        let d = b.i0 - k.idx; if (d < 0) d += tr.N;
        if (d * tr.spacing < 60) want = b.lane * 0.62;
      }
      // steer around goo blobs on the road ahead
      for (const g of r.objs) {
        if (g.t !== 'goo') continue;
        let d = g.i - k.idx; if (d < 0) d += tr.N;
        const m = d * tr.spacing;
        if (m > 2 && m < 30) {
          const gl = g.lat / (s.hw || 1);
          if (Math.abs(gl - want) < 0.3) want = gl + (gl > 0 ? -0.45 : 0.45);
        }
      }
      // dodge the kart right in front
      for (const o2 of r.karts) {
        if (o2 === k) continue;
        let d = o2.progress - k.progress;
        if (d > 0 && d * tr.spacing < 9 && Math.abs(o2.lat - k.lat) < 2.4) want += (o2.lat > k.lat ? -0.6 : 0.6);
      }
      this.lane = LK.damp(this.lane, LK.clamp(want, -0.8, 0.8), 1.5, dt);

      let look = 7 + fs * 0.5;
      // a fork ahead: take this driver's path for this lap
      let path = null;
      for (const d of [0, 16, 32, 48]) {
        const q = tr.at(k.idx + Math.round(d / tr.spacing));
        if (q.isl) { path = { fork: q.fork, n: q.isl.length + 1 }; break; }
      }
      const block = this.dodge(look, path, fs);
      if (block) look = Math.max(8, Math.min(look, block.dist));
      const t = tr.at(k.idx + Math.round(look / tr.spacing));
      let lat = this.lane * t.hw;
      if (path && t.isl) {
        const j = Math.floor(this.seed * 7 + path.fork * 3 + k.lap) % path.n;
        const now = tr.isSplit(s) ? tr.laneOf(s, k.lat) : j; // already inside: stay on the path we are on
        const sp = tr.laneSpan(t, now);
        lat = (sp[0] + sp[1]) / 2 + this.lane * Math.max(0, (sp[1] - sp[0]) / 2 - 2);
      }
      if (block) {
        this.avoid = LK.damp(this.avoid || 0, block.lat - lat, 9, dt);
      } else this.avoid = LK.damp(this.avoid || 0, 0, 3, dt);
      lat += this.avoid;
      if (Math.abs(lat) > t.hw - 1.2) lat = Math.sign(lat) * (t.hw - 1.2);
      const tx = t.x + t.rx * lat, tz = t.z + t.rz * lat;
      const desired = Math.atan2(tx - k.x, tz - k.z);
      const diff = LK.wrapAngle(desired - k.yaw);
      o.steer = LK.clamp(-diff * 2.6, -1, 1);

      // slow for tight corners coming up
      const far = tr.at(k.idx + Math.round((14 + fs * 0.9) / tr.spacing));
      const bend = Math.abs(LK.wrapAngle(far.yaw - s.yaw));
      const st = LK.driverStats(LK.DRIVERS.find((d) => d.id === k.driverId));
      const cornerSpeed = st.maxSpeed * LK.clamp(1.25 - bend * 0.55 / Math.sqrt(st.handling), 0.45, 1);
      o.throttle = 1; o.brake = 0;
      if (fs > cornerSpeed + 2) { o.throttle = 0; if (fs > cornerSpeed + 6) o.brake = 0.6; }
      if (Math.abs(diff) > 1.1 && fs > 12) { o.throttle = 0; o.brake = 0.5; }
      return o;
    }

    // an obstacle on the way: { dist, lat = where to pass it }, or null
    dodge(look, path, fs) {
      const r = this.race, k = this.k, tr = r.track, N = tr.N, sp = tr.spacing;
      if (!tr.obstacles.length) return null;
      let best = null, bestM = Infinity;
      const pos = {};
      for (const o of tr.obstacles) {
        let d = o.i - k.idx; if (d < -N / 2) d += N; if (d < 0) d += 0;
        const m = d * sp;
        if (m < 1 || m > 34 || m >= bestM) continue;
        const q = tr.obstaclePos(o, r.time + m / Math.max(10, fs), pos);
        // where would we be when we get there? halfway between now and the aim point
        const f = Math.min(1, m / look);
        const here = k.lat + (this.lane * tr.at(o.i).hw - k.lat) * f;
        const need = o.r + 1.9;
        if (Math.abs(q.lat - here) >= need && Math.abs(q.lat - k.lat) >= need) continue;
        const s = tr.at(o.i);
        let left = -s.hw, right = s.hw;
        if (tr.isSplit(s)) {
          const j = tr.laneOf(s, k.lat), span = tr.laneSpan(s, j);
          if (q.lat < span[0] - 1 || q.lat > span[1] + 1) continue; // on another path
          left = span[0]; right = span[1];
        }
        const roomL = q.lat - o.r - left, roomR = right - q.lat - o.r;
        let side = here < q.lat ? -1 : 1;
        if ((side < 0 && roomL < 2.4) || (side > 0 && roomR < 2.4)) side = roomL > roomR ? -1 : 1;
        best = { dist: m, lat: LK.clamp(q.lat + side * (need + 0.5), left + 1.2, right - 1.2) };
        bestM = m;
      }
      return best;
    }

    // lane (-1..1 of the half width) of the best coin / box 8-45 m ahead, or null
    pickupLane(k, tr, r) {
      const N = tr.N, sp = tr.spacing, hw = tr.s[k.idx].hw || 1;
      const needBox = !k.item && !(k.itemRoll > 0);
      let best = null, bestD = Infinity;
      if (needBox) {
        tr.boxSpots.forEach((b, j) => {
          if (r.boxT[j] > 0.4) return;
          let d = b.i - k.idx; if (d < 0) d += N;
          const m = d * sp;
          if (m < 6 || m > 45) return;
          const cost = m + Math.abs(b.lat - k.lat) * 2;
          if (cost < bestD) { bestD = cost; best = b.lat / hw; }
        });
        if (best != null) return best;
      }
      if (k.coins >= LK.Powers.T.maxCoins) return null;
      tr.coinSpots.forEach((c, j) => {
        if (r.coinT[j] > 0) return;
        let d = c.i - k.idx; if (d < 0) d += N;
        const m = d * sp;
        if (m < 5 || m > 35) return;
        const cost = m + Math.abs(c.lat - k.lat) * 3;
        if (cost < bestD) { bestD = cost; best = c.lat / hw; }
      });
      return best;
    }

    // should I use my item now?
    wantItem(id) {
      const r = this.race, k = this.k, tr = r.track, sp = tr.spacing;
      if (k.respawnT > 0 || this.holdT < 0.4) return false;
      let ahead = Infinity, behind = Infinity, near = Infinity;
      for (const o of r.karts) {
        if (o === k || o.finished) continue;
        const d = (o.progress - k.progress) * sp;
        if (d > 0) ahead = Math.min(ahead, d); else behind = Math.min(behind, -d);
        if (o.ghostT <= 0 && o.respawnT <= 0) near = Math.min(near, Math.hypot(o.x - k.x, o.z - k.z));
      }
      // danger: a glove flying at me or goo just ahead
      let danger = false;
      for (const g of r.objs) {
        if (g.own === k.id) continue;
        if (g.t === 'boing' && g.tgt === k.id && (k.progress - g.p) * sp < 40) danger = true;
        if (g.t === 'goo') { let d = g.i - k.idx; if (d < 0) d += tr.N; if (d * sp < 12 && Math.abs(g.lat - k.lat) < 2.5) danger = true; }
      }
      const place = r.placeOf(k), n = r.karts.length;
      const s = tr.s[k.idx], far = tr.at(k.idx + Math.round(60 / sp));
      const straight = Math.abs(LK.wrapAngle(far.yaw - s.yaw)) < 0.35 && s.toGap > 70;
      const bored = this.holdT > 8 + this.wait * 2;
      const hurt = k.spinT > 0 || k.flatT > 0 || k.shrinkT > 0;
      switch (id) {
        case 'turbo': return (straight && !hurt) || (hurt && k.recoverT > 0) || bored;
        case 'goo': return behind < 14 || bored;
        case 'boing': return ahead < 70 || bored;
        case 'bubble': return danger || behind < 10 || this.holdT > 3 + this.wait;
        case 'ghost': return danger || (k.offroad && place > 2) || this.holdT > 4 + this.wait * 2;
        case 'zap': return place > Math.max(2, n / 2) ? this.holdT > this.wait : bored;
        case 'magnet': return k.coins < 6 || bored;
        case 'honk': return near < 7.5 || bored;
      }
      return bored;
    }
  }

  LK.LocalController = LocalController;
  LK.RemoteController = RemoteController;
  LK.AIController = AIController;
})(window.LK);

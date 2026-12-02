// Track engine: turns a track definition (tracks/<folder>/track.js) into
//  - a sampled centerline (every ~2 m) used by physics, AI, lap counting and the minimap
//  - wide open areas, forks (islands that split the road into 2-3 paths, each at its own height) and obstacles
//  - meshes (road, kerbs, shoulders, walls, skirts, pillars, ramps, islands, obstacles, boost pads, start line)
// Track definition format is documented in Tracks/CLAUDE.md.
'use strict';
(function (LK) {
  const DEF = { width: 16, shoulder: 8, wall: true, bank: 1, skirt: 'ground', pillars: false };

  // obstacle kinds: r = collision radius (m). soft = no collision, slows you (mud). mover = slides side to side.
  const OBSTACLES = {
    rock: { r: 1.5 }, tree: { r: 1.1 }, pine: { r: 1.1 }, crate: { r: 1.15 }, cone: { r: 0.65 }, barrel: { r: 0.95 },
    tyres: { r: 1.25 }, hay: { r: 1.45 }, snowman: { r: 1.2 }, candy: { r: 0.85 }, gumdrop: { r: 1.45 },
    mushroom: { r: 1.25 }, crystal: { r: 1.15 }, lavarock: { r: 1.55 }, pillar: { r: 1.2 }, mud: { r: 3.2, soft: true },
    sheep: { r: 1.25, mover: true }, penguin: { r: 1.0, mover: true }, donut: { r: 1.5, mover: true }, boulder: { r: 1.7, mover: true },
  };
  LK.OBSTACLES = OBSTACLES;
  const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

  class Track {
    constructor(def) {
      this.def = def;
      const o = Object.assign({}, DEF, def.defaults || {});
      this.opt = o;
      const ctrl = def.points.map((p) => {
        const e = p[3] || {};
        return {
          v: new THREE.Vector3(p[0], p[2] || 0, p[1]),
          w: e.w != null ? e.w : o.width,
          sh: e.shoulder != null ? e.shoulder : o.shoulder,
          wall: e.wall != null ? e.wall : o.wall,
          bank: e.bank != null ? e.bank : o.bank,
          gap: !!e.gap,
          ramp: !!e.ramp,
        };
      });
      this.ctrl = ctrl;
      const curve = new THREE.CatmullRomCurve3(ctrl.map((c) => c.v), true, 'centripetal');
      this.curve = curve;
      const len = curve.getLength();
      const N = Math.max(60, Math.round(len / 2));
      this.N = N;
      this.length = len;
      this.spacing = len / N;
      const pts = curve.getSpacedPoints(N);
      const nc = ctrl.length;
      const S = (this.s = []);
      for (let i = 0; i < N; i++) {
        const u = i / N;
        const t = curve.getUtoTmapping(u);
        const sf = t * nc;
        const k = Math.floor(sf) % nc, f = sf - Math.floor(sf);
        const a = ctrl[k], b = ctrl[(k + 1) % nc];
        // ramps and gaps keep a straight slope (the spline would round the lip off and kill the launch)
        const y = a.ramp || a.gap ? LK.lerp(a.v.y, b.v.y, f) : pts[i].y;
        S.push({
          i, x: pts[i].x, y, z: pts[i].z,
          hw: LK.lerp(a.w, b.w, f) / 2,
          sh: LK.lerp(a.sh, b.sh, f),
          bankMul: LK.lerp(a.bank, b.bank, f),
          wall: a.wall, gap: a.gap, ramp: a.ramp,
          dist: i * this.spacing,
          wide: 0, surf: null, isl: null, lift: null, fork: -1, fill: null,
        });
      }
      // tangents, right vectors, slope, curvature -> auto-bank
      for (let i = 0; i < N; i++) {
        const p = S[(i - 1 + N) % N], n = S[(i + 1) % N], s = S[i];
        let tx = n.x - p.x, tz = n.z - p.z;
        const l = Math.hypot(tx, tz) || 1;
        tx /= l; tz /= l;
        s.tx = tx; s.tz = tz;
        s.rx = -tz; s.rz = tx; // right-hand side when driving forward
        s.slope = (n.y - p.y) / (2 * this.spacing);
        s.yaw = Math.atan2(tx, tz);
      }
      for (let i = 0; i < N; i++) {
        const a = S[(i - 3 + N) % N], b = S[(i + 3) % N];
        S[i].curv = LK.wrapAngle(b.yaw - a.yaw) / (6 * this.spacing);
      }
      // smooth curvature then bank (outer edge raised). sb = height change per metre of lateral offset
      for (let i = 0; i < N; i++) {
        let c = 0;
        for (let j = -5; j <= 5; j++) c += S[(i + j + N) % N].curv;
        const ang = LK.clamp((c / 11) * 9 * S[i].bankMul, -0.42, 0.42);
        S[i].sb = -Math.tan(ang); // right turn (curv<0) -> left side (lat<0) higher
      }
      // distance to the next gap (metres), used by AI and respawn
      let next = Infinity;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = N - 1; i >= 0; i--) {
          if (S[i].gap) next = 0; else next += this.spacing;
          S[i].toGap = next;
        }
      }
      this.applyZones();
      this.boosts = (def.boosts || []).map((b) => {
        let i0 = this.refIdx(b);
        const n = Math.max(2, Math.round((b.len || 8) / this.spacing));
        return { i0, n, lane: b.lane || 0, w: b.width || 4.2 };
      });
      this.buildObstacles();
      this.placePickups();
      this.bounds = this.computeBounds();
    }

    // ---------------------------------------------------------------- areas and forks
    // def.areas: the road opens into a wide field. def.forks: islands split it into 2-3 paths.
    applyZones() {
      const def = this.def, sp = this.spacing;
      this.areas = []; this.forks = [];
      // widen one sample towards half width `half` by f (0..1); wide road cannot be steeply banked
      const widen = (s, half, f) => {
        const lim = LK.lerp(Math.abs(s.sb), Math.min(Math.abs(s.sb), 1.3 / half), f);
        s.sb = (s.sb < 0 ? -1 : 1) * lim;
        s.hw = LK.lerp(s.hw, Math.max(s.hw, half), f);
        s.wide = Math.max(s.wide, f);
      };
      for (const a of def.areas || []) {
        const i0 = this.refIdx(a), n = Math.round((a.len || 70) / sp), L = n * sp;
        const R = Math.min(a.ramp || 20, L / 3), half = (a.width || 34) / 2;
        for (let k = 0; k <= n; k++) {
          const s = this.at(i0 + k), d = k * sp, f = smooth(Math.min(d / R, (L - d) / R));
          widen(s, half, f);
          if (f > 0.35) s.surf = a.surf || null;
        }
        this.areas.push({ i0, n, len: L, ramp: R, def: a });
      }
      for (const fk of def.forks || []) {
        const i0 = this.refIdx(fk), n = Math.round((fk.len || 100) / sp), L = n * sp;
        const lanes = fk.lanes || [9, 9], gap = fk.island || 8, m = lanes.length;
        const half = (lanes.reduce((a, b) => a + b, 0) + gap * (m - 1)) / 2;
        const centres = [];
        let x = -half;
        for (let j = 0; j < m - 1; j++) { x += lanes[j]; centres.push(x + gap / 2); x += gap; }
        const R = Math.min(fk.ramp || 22, L / 4), T = 14;
        const id = this.forks.length;
        for (let k = 0; k <= n; k++) {
          const s = this.at(i0 + k), d = k * sp;
          widen(s, half, smooth(Math.min(d / R, (L - d) / R)));
          const g = smooth(Math.min((d - R * 0.7) / T, (L - R * 0.7 - d) / T)); // island width
          const lf = smooth(Math.min((d - R) / (L * 0.3), (L - R - d) / (L * 0.3))); // height of each path
          s.isl = centres.map((c) => { const cc = c * s.hw / Math.max(half, s.hw), w = (gap / 2) * g; return [cc - w, cc + w]; });
          s.lift = lanes.map((w, j) => ((fk.lift && fk.lift[j]) || 0) * lf);
          s.fork = id;
          s.fill = fk.fill || 'grass';
        }
        this.forks.push({ i0, n, len: L, ramp: R, lanes: m, def: fk });
      }
    }

    // which path (0 = leftmost) the lateral position is on
    laneOf(s, lat) {
      if (!s.isl) return 0;
      let j = 0;
      while (j < s.isl.length && lat > (s.isl[j][0] + s.isl[j][1]) / 2) j++;
      return j;
    }
    liftOf(s, lat) { return s.lift ? s.lift[this.laneOf(s, lat)] : 0; }
    // road surface height at sample s, lateral lat
    surfaceY(s, lat) { return s.y + LK.clamp(lat, -s.hw, s.hw) * s.sb + this.liftOf(s, lat); }
    // is the road actually split here (an island with some width)?
    isSplit(s) { return !!s.isl && s.isl.some((g) => g[1] - g[0] > 0.6); }
    // [left, right] lateral edges of path j
    laneSpan(s, j) { return [j > 0 ? s.isl[j - 1][1] : -s.hw, j < s.isl.length ? s.isl[j][0] : s.hw]; }
    inIsland(s, lat, pad) { return !!s.isl && s.isl.some((g) => g[1] - g[0] > 0.3 && lat > g[0] - (pad || 0) && lat < g[1] + (pad || 0)); }
    // push a lateral position out of any island (pad = clearance)
    clearLat(s, lat, pad) {
      if (s.isl) for (const g of s.isl) if (g[1] - g[0] > 0.3 && lat > g[0] - pad && lat < g[1] + pad) return lat < (g[0] + g[1]) / 2 ? g[0] - pad : g[1] + pad;
      return lat;
    }
    // lane -1..1 -> metres. On a split road -1 = the left path, +1 = the right one.
    laneLat(i, lane) {
      const s = this.at(i);
      if (this.isSplit(s)) {
        const m = s.isl.length + 1, j = lane < -0.2 ? 0 : lane > 0.2 ? m - 1 : Math.floor(m / 2);
        const sp = this.laneSpan(s, j);
        return (sp[0] + sp[1]) / 2;
      }
      return LK.clamp(lane, -1, 1) * s.hw * 0.62;
    }

    // ---------------------------------------------------------------- obstacles (pure data)
    //   this.obstacles = [{ i, lat, x, y, z, r, type, soft, move: { amp, period } | null, phase }]
    // Listed in def.obstacles [{ cp|at, shift, lat: -1..1, type, r, move }], or generated inside an area
    // (area.obstacles: type or [types], area.count) or on one path of a fork (fork.hazards: { lane, type, n }).
    buildObstacles() {
      const def = this.def, sp = this.spacing, list = (this.obstacles = []);
      const add = (i, lat, type, extra) => {
        const base = OBSTACLES[type] || OBSTACLES.rock, s = this.at(i);
        if (s.gap) return;
        const r = (extra && extra.r) || base.r;
        let move = (extra && extra.move) || (base.mover ? { amp: 0.25, period: 4.5 } : null);
        // never leave a slot too narrow for a kart (it would wedge): push the obstacle against that edge
        if (!base.soft && !move) {
          if (s.isl) for (const g of s.isl) {
            if (g[1] - g[0] < 0.4) continue;
            if (lat < g[0] && g[0] - lat - r < 2.8) lat = Math.max(lat, g[0] - r * 0.7);
            else if (lat > g[1] && lat - g[1] - r < 2.8) lat = Math.min(lat, g[1] + r * 0.7);
          }
          const edge = s.hw + s.sh;
          if (edge - Math.abs(lat) - r < 2.8) lat = Math.sign(lat || 1) * (edge - r * 0.7);
        }
        if (move) {
          const room = Math.max(0, s.hw - Math.abs(lat) - r - 0.4);
          move = { amp: Math.min(room, move.amp * s.hw), period: move.period || 4.5 };
        }
        list.push({ i: s.i, lat, type, r, soft: !!base.soft, move, phase: (list.length * 1.7) % (Math.PI * 2),
          x: s.x + s.rx * lat, y: this.surfaceY(s, lat), z: s.z + s.rz * lat });
      };
      for (const o of def.obstacles || []) {
        const i = this.refIdx(o), s = this.at(i);
        add(i, this.clearLat(s, (o.lat || 0) * s.hw, 1.6), o.type || 'rock', o);
      }
      const PATTERN = [-0.5, 0.22, 0.66, -0.14, -0.68, 0.48, 0.02];
      for (const a of this.areas) {
        const d = a.def;
        if (!d.obstacles) continue;
        const types = [].concat(d.obstacles), n = d.count || Math.round(a.len / 12);
        for (let j = 0; j < n; j++) {
          const dist = a.ramp * 0.8 + ((a.len - a.ramp * 1.6) * (j + 0.5)) / n;
          const i = a.i0 + Math.round(dist / sp), s = this.at(i), type = types[j % types.length];
          add(i, PATTERN[(j + a.i0) % PATTERN.length] * s.hw, type, { move: OBSTACLES[type] && OBSTACLES[type].mover ? d.move : null });
        }
      }
      for (const f of this.forks) {
        for (const h of [].concat(f.def.hazards || [])) {
          const n = h.n || 3;
          for (let j = 0; j < n; j++) {
            const dist = f.ramp + 8 + ((f.len - f.ramp * 2 - 16) * (j + 0.5)) / n;
            const i = f.i0 + Math.round(dist / sp), s = this.at(i);
            if (!this.isSplit(s)) continue;
            const span = this.laneSpan(s, LK.clamp(h.lane || 0, 0, s.isl.length));
            const r = (OBSTACLES[h.type] || OBSTACLES.cone).r;
            const side = j % 2 ? 1 : -1, off = Math.max(0, (span[1] - span[0]) / 2 - r - 0.3);
            add(i, (span[0] + span[1]) / 2 + side * off, h.type || 'cone');
          }
        }
      }
    }
    // where an obstacle is at race time t (movers slide across the road)
    obstaclePos(o, t, out) {
      out = out || {};
      if (!o.move) { out.x = o.x; out.y = o.y; out.z = o.z; out.lat = o.lat; return out; }
      const s = this.s[o.i], lat = o.lat + o.move.amp * Math.sin((t * Math.PI * 2) / o.move.period + o.phase);
      out.x = s.x + s.rx * lat; out.z = s.z + s.rz * lat; out.y = this.surfaceY(s, lat); out.lat = lat;
      return out;
    }
    // is there an obstacle within `pad` metres of (sample i, lat)?
    blocked(i, lat, pad) {
      const N = this.N, sp = this.spacing;
      for (const o of this.obstacles) {
        if (o.soft) continue;
        let d = Math.abs(o.i - (((i % N) + N) % N));
        if (d > N / 2) d = N - d;
        const m = d * sp;
        if (m > o.r + pad + 1) continue;
        const amp = o.move ? o.move.amp : 0;
        if (Math.hypot(m, Math.max(0, Math.abs(o.lat - lat) - amp)) < o.r + pad) return true;
      }
      return false;
    }

    // Sample index of a { cp, shift } or { at } reference.
    refIdx(b) {
      const N = this.N;
      let i0;
      if (b.cp != null && this.ctrl[b.cp]) i0 = this.nearestSample(this.ctrl[b.cp].v) + Math.round((b.shift || 0) / this.spacing);
      else i0 = Math.round((((+b.at || 0) % 1 + 1) % 1) * N) + Math.round((b.shift || 0) / this.spacing);
      return ((i0 % N) + N) % N;
    }

    // Coins + item boxes -> world positions (pure data, runs in Node too).
    //   this.coinSpots = [{ x, y, z, gy, i, lat }]   (y = coin centre, gy = road under it)
    //   this.boxSpots  = [{ x, y, z, gy, i, lat, row }]
    // Tracks list them in def.coins / def.itemBoxes; then the engine adds trails on every path of a fork,
    // through every area and along empty stretches (def.coinFill: false turns that off).
    placePickups() {
      const def = this.def, N = this.N, sp = this.spacing;
      const coins = (this.coinSpots = []), boxes = (this.boxSpots = []);
      const spot = (i, lat, up) => {
        const p = this.pointAt(i, lat);
        return { x: p.x, y: p.y + up, z: p.z, gy: p.y, i: ((Math.round(i) % N) + N) % N, lat };
      };
      const coinAt = (i, lat) => {
        const s = this.at(i);
        if (s.gap || this.blocked(i, lat, 1.1)) return;
        coins.push(spot(i, this.clearLat(s, lat, 1.1), 1.0));
      };
      const boxRow = (i0, n) => {
        // never in a gap or on a ramp lip: slide forward to solid road
        let i = i0;
        for (let k = 0; k < 40 && (this.at(i).gap || this.at(i).ramp || this.at(i + 2).gap); k++) i++;
        const s = this.at(i);
        const row = boxes.length ? boxes[boxes.length - 1].row + 1 : 0;
        const across = (left, right, cnt) => {
          const mid = (left + right) / 2, half = (right - left) / 2;
          for (let j = 0; j < cnt; j++) {
            const lat = mid + (-1 + (2 * j + 1) / cnt) * half * 0.78;
            if (this.blocked(i, lat, 1.6)) continue;
            const b = spot(i, lat, 1.35); b.row = row; boxes.push(b);
          }
        };
        if (this.isSplit(s)) for (let j = 0; j <= s.isl.length; j++) { const p = this.laneSpan(s, j); across(p[0], p[1], LK.clamp(Math.round((p[1] - p[0]) / 4.6), 1, 3)); }
        else across(-s.hw, s.hw, n || LK.clamp(Math.round((s.hw * 2) / 4.6), 3, 7));
      };
      const coinLine = (i0, lane, n, gap) => {
        for (let j = 0; j < n; j++) {
          const i = i0 + Math.round((j * gap) / sp);
          coinAt(i, this.laneLat(i, lane));
        }
      };
      if (Array.isArray(def.itemBoxes)) for (const b of def.itemBoxes) boxRow(this.refIdx(b), b.n);
      else for (const f of [0.15, 0.5, 0.8]) boxRow(Math.round(f * N));
      if (Array.isArray(def.coins)) for (const c of def.coins) coinLine(this.refIdx(c), c.lane || 0, c.n || 6, c.gap || 3);
      if (def.coinFill === false) return;

      const near = (list, i, metres) => list.some((c) => { let d = Math.abs(c.i - (((i % N) + N) % N)); if (d > N / 2) d = N - d; return d * sp < metres; });
      // every path of a fork: groups of coins
      for (const f of this.forks) {
        for (let j = 0; j < f.lanes; j++) {
          let n = j * 3;
          for (let d = f.ramp + 2; d < f.len - f.ramp; d += 4.2, n++) {
            const i = f.i0 + Math.round(d / sp), s = this.at(i);
            if (n % 9 >= 6 || !this.isSplit(s) || near(boxes, i, 7)) continue;
            const p = this.laneSpan(s, j), room = Math.max(0, (p[1] - p[0]) / 2 - 2.2);
            const lat = (p[0] + p[1]) / 2 + Math.sin(d * 0.11 + j * 2) * room * 0.6;
            if (!coins.some((c) => c.i === s.i && Math.abs(c.lat - lat) < 1.5)) coinAt(i, lat);
          }
        }
      }
      // open areas: a weaving trail through the obstacles
      for (const a of this.areas) {
        for (let d = a.ramp * 0.6; d < a.len - a.ramp * 0.6; d += 4.4) {
          const i = a.i0 + Math.round(d / sp), s = this.at(i);
          if (near(boxes, i, 7)) continue;
          let lat = Math.sin(d * 0.12) * s.hw * 0.55;
          if (this.blocked(i, lat, 1.4)) lat = -lat;
          coinAt(i, lat);
        }
      }
      // everywhere else: no long stretch without coins
      const LANES = [-0.55, 0.5, 0, 0.6, -0.4];
      let lane = 0;
      for (let d = 60; d < this.length - 30; d += 44) {
        const i0 = Math.round(d / sp);
        if (near(coins, i0 + 4, 24) || near(boxes, i0, 12) || near(boxes, i0 + 7, 8)) continue;
        let bad = false;
        for (let j = -3; j < 12; j++) if (this.at(i0 + j).gap || this.at(i0 + j).ramp) bad = true;
        if (bad) continue;
        coinLine(i0, LANES[lane++ % LANES.length], 5, 3.2);
      }
    }

    computeBounds() {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const s of this.s) {
        x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x);
        z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z);
        y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y);
      }
      return { x0, x1, z0, z1, y0, y1 };
    }

    at(i) { return this.s[((i % this.N) + this.N) % this.N]; }

    nearestSample(v) {
      let best = Infinity, bi = 0;
      for (const s of this.s) {
        const d = (s.x - v.x) ** 2 + (s.y - v.y) ** 2 + (s.z - v.z) ** 2;
        if (d < best) { best = d; bi = s.i; }
      }
      return bi;
    }

    // Closest point on the centerline near sample `hint` (or anywhere when hint < 0).
    // Returns { i, t, lat, cy } where cy is the centerline height there.
    project(x, y, z, hint, out) {
      out = out || {};
      const N = this.N, S = this.s;
      let best = Infinity;
      const from = hint < 0 ? 0 : hint - 8, to = hint < 0 ? N - 1 : hint + 14;
      for (let j = from; j <= to; j++) {
        const a = S[((j % N) + N) % N], b = S[(((j + 1) % N) + N) % N];
        const ex = b.x - a.x, ez = b.z - a.z;
        let t = ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = a.x + ex * t, qz = a.z + ez * t;
        const dx = x - qx, dz = z - qz;
        const cy = a.y + (b.y - a.y) * t;
        const dy = y - cy;
        const cost = dx * dx + dz * dz + (dy > 13 || dy < -7 ? 4000 : 0);
        if (cost < best) {
          best = cost;
          out.i = ((j % N) + N) % N;
          out.t = t;
          out.cy = cy;
          const rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t;
          out.lat = dx * rx + dz * rz;
        }
      }
      return out;
    }

    // Surface height at a projected point, or null when there is no ground (gap / off an open edge).
    groundAt(p) {
      const a = this.s[p.i], b = this.at(p.i + 1);
      if (a.gap) return null;
      const lim = a.hw + a.sh;
      const al = Math.abs(p.lat);
      if (al > lim + (a.wall ? 0.5 : 0)) return null;
      const sb = a.sb + (b.sb - a.sb) * p.t;
      const latC = LK.clamp(p.lat, -a.hw, a.hw); // shoulders stay level with the road edge
      let lift = 0;
      if (a.lift || b.lift) { const la = this.liftOf(a, p.lat); lift = la + (this.liftOf(b, p.lat) - la) * p.t; }
      return p.cy + latC * sb + lift;
    }

    // World position on the track: sample i, lateral offset (metres, + = right), on the road surface.
    pointAt(i, lat) {
      const s = this.at(Math.round(i));
      return { x: s.x + s.rx * lat, y: this.surfaceY(s, lat), z: s.z + s.rz * lat, yaw: s.yaw, s };
    }

    // Starting grid: slot 0 is pole position.
    gridSlot(k) {
      const row = Math.floor(k / 2);
      const back = Math.round((5 + row * 7 + (k % 2) * 3) / this.spacing);
      const i = this.N - back;
      const s = this.at(i);
      const lat = (k % 2 ? 1 : -1) * s.hw * 0.42;
      const p = this.pointAt(i, lat);
      return { x: p.x, y: p.y, z: p.z, yaw: s.yaw, idx: ((i % this.N) + this.N) % this.N };
    }

    // ---------------------------------------------------------------- meshes
    buildMeshes(scene) {
      const th = this.def.theme;
      const S = this.s, N = this.N;
      const group = new THREE.Group();
      scene.add(group);
      this.group = group;

      const road = new Ribbons();
      const deco = new Ribbons();
      const glow = new Ribbons(); // lava in fork islands
      const surfs = {};
      const kerbA = new THREE.Color(th.kerb[0]), kerbB = new THREE.Color(th.kerb[1]);
      const wallA = new THREE.Color(th.wall[0]), wallB = new THREE.Color(th.wall[1]);
      const shoulderC = new THREE.Color(th.shoulder), skirtC = new THREE.Color(th.skirt), underC = new THREE.Color(th.under || th.skirt);
      const rampA = new THREE.Color(0xffd21a), rampB = new THREE.Color(0x222222);
      const groundY = th.groundY != null ? th.groundY : 0;
      const skirtDepth = this.opt.skirt === 'ground' ? null : this.opt.skirt;
      const KERB = 1.2;
      const FILL = { grass: 0x5fc94a, rock: 0x8a7a6a, candy: 0xff9ad0, snow: 0xf4faff, water: 0x2fa8ff, lava: 0xff6a00, sand: 0xf2c87a, dirt: 0x9a6a3a, jelly: 0xb86aff };

      // j = which path's height to use (defaults to the one under lat)
      const P = (s, lat, dy, j) => {
        const lc = LK.clamp(lat, -s.hw, s.hw);
        const lift = s.lift ? s.lift[j != null ? j : this.laneOf(s, lat)] : 0;
        return [s.x + s.rx * lat, s.y + lc * s.sb + lift + (dy || 0), s.z + s.rz * lat];
      };
      const decoSpots = [];
      for (let i = 0; i < N; i++) {
        const a = S[i], b = S[(i + 1) % N];
        if (a.gap) continue;
        const v0 = a.dist / (a.hw * 2), v1 = v0 + this.spacing / (a.hw * 2);
        // islands of this segment (zero width where only one end is in the fork)
        const flat = (g) => g.map((x) => { const c = (x[0] + x[1]) / 2; return [c, c]; });
        const isA = a.isl || (b.isl ? flat(b.isl) : []), isB = b.isl || (a.isl ? flat(a.isl) : []);
        const m = isA.length + 1;
        const spanOf = (s, is, j) => [j > 0 ? is[j - 1][1] : -s.hw, j < is.length ? is[j][0] : s.hw];
        for (let j = 0; j < m; j++) {
          const la = spanOf(a, isA, j), lb = spanOf(b, isB, j);
          const quad = [P(a, la[0], 0, j), P(a, la[1], 0, j), P(b, lb[1], 0, j), P(b, lb[0], 0, j)];
          if (a.surf) {
            const r = surfs[a.surf] || (surfs[a.surf] = new Ribbons());
            const u = (lat) => lat / 9, va = a.dist / 9, vb = (a.dist + this.spacing) / 9;
            r.quad(quad[0], quad[1], quad[2], quad[3], null, [u(la[0]), va, u(la[1]), va, u(lb[1]), vb, u(lb[0]), vb]);
          } else if (a.isl || a.wide > 0.02) {
            const va = a.dist / 14, vb = (a.dist + this.spacing) / 14;
            // a path of a fork keeps its own edge lines; a wide stretch repeats them every 16 m, straight
            const uv = a.isl ? [0, va, 1, va, 1, vb, 0, vb] : [0.5 + la[0] / 16, va, 0.5 + la[1] / 16, va, 0.5 + lb[1] / 16, vb, 0.5 + lb[0] / 16, vb];
            road.quad(quad[0], quad[1], quad[2], quad[3], null, uv);
          } else road.quad(quad[0], quad[1], quad[2], quad[3], null, [0, v0, 1, v0, 1, v1, 0, v1]);
        }
        // the islands themselves: a low wall on both sides and a filling (grass, water, lava, nothing...)
        for (let k = 0; k < m - 1; k++) {
          const wa = isA[k][1] - isA[k][0], wb = isB[k][1] - isB[k][0];
          if (wa < 0.05 && wb < 0.05) continue;
          const fill = a.fill || 'grass';
          const wc = Math.floor(i / 2) % 2 ? kerbA : kerbB;
          const L0 = P(a, isA[k][0], 0, k), L1 = P(b, isB[k][0], 0, k);
          const R0 = P(a, isA[k][1], 0, k + 1), R1 = P(b, isB[k][1], 0, k + 1);
          for (const e of [[L0, L1], [R0, R1]]) {
            deco.quad(e[0], [e[0][0], e[0][1] + 0.85, e[0][2]], [e[1][0], e[1][1] + 0.85, e[1][2]], e[1], wc, null);
          }
          const sink = fill === 'water' || fill === 'lava' ? 0.55 : 0.04;
          const f0 = Math.min(L0[1], R0[1]) - sink, f1 = Math.min(L1[1], R1[1]) - sink;
          if (fill === 'void') {
            for (const e of [[L0, L1], [R0, R1]]) deco.quad(e[0], e[1], [e[1][0], e[1][1] - 1.6, e[1][2]], [e[0][0], e[0][1] - 1.6, e[0][2]], skirtC);
          } else {
            for (const e of [[L0, L1], [R0, R1]]) {
              if (e[0][1] - f0 > 0.06 || e[1][1] - f1 > 0.06) deco.quad(e[0], e[1], [e[1][0], f1, e[1][2]], [e[0][0], f0, e[0][2]], skirtC);
            }
            const into = fill === 'lava' ? glow : deco;
            into.quad([L0[0], f0, L0[2]], [R0[0], f0, R0[2]], [R1[0], f1, R1[2]], [L1[0], f1, L1[2]], new THREE.Color(FILL[fill] || FILL.grass));
            if (wa > 4 && i % 4 === 0 && fill !== 'water' && fill !== 'lava') decoSpots.push({ x: (L0[0] + R0[0]) / 2, y: f0, z: (L0[2] + R0[2]) / 2, fill });
          }
        }
        if (a.ramp) {
          const c = Math.floor(i / 1) % 2 ? rampA : rampB;
          deco.quad(P(a, -a.hw, 0.04), P(a, a.hw, 0.04), P(b, b.hw, 0.04), P(b, -b.hw, 0.04), c);
        }
        for (const side of [-1, 1]) {
          const lane = side < 0 ? 0 : m - 1;
          const ea = a.hw * side, eb = b.hw * side;
          const order = side < 0 ? (q0, q1, q2, q3) => [q1, q0, q3, q2] : (q0, q1, q2, q3) => [q0, q1, q2, q3];
          let outA = ea, outB = eb;
          if (a.sh > 0.5) {
            const kc = Math.floor(i / 2) % 2 ? kerbA : kerbB;
            const k = order(P(a, ea, 0.02, lane), P(a, ea + side * KERB, 0.02, lane), P(b, eb + side * KERB, 0.02, lane), P(b, eb, 0.02, lane));
            deco.quad(k[0], k[1], k[2], k[3], kc);
            const s2 = order(P(a, ea + side * KERB, 0.01, lane), P(a, ea + side * a.sh, 0.01, lane), P(b, eb + side * b.sh, 0.01, lane), P(b, eb + side * KERB, 0.01, lane));
            deco.quad(s2[0], s2[1], s2[2], s2[3], shoulderC);
            outA = ea + side * a.sh; outB = eb + side * b.sh;
          }
          const ta = P(a, outA, 0, lane), tb = P(b, outB, 0, lane);
          if (a.wall) {
            const wc = Math.floor(i / 3) % 2 ? wallA : wallB;
            const h = th.wallHeight || 1.1;
            deco.quad(ta, [ta[0], ta[1] + h, ta[2]], [tb[0], tb[1] + h, tb[2]], tb, wc, null, true);
          }
          // skirt down to the ground (or a slab of fixed depth for floating tracks)
          const lift = a.lift ? a.lift[lane] : 0;
          const ba = skirtDepth == null ? groundY - 0.5 : ta[1] - skirtDepth - Math.max(0, lift);
          const bb = skirtDepth == null ? groundY - 0.5 : tb[1] - skirtDepth - Math.max(0, lift);
          if (ta[1] - ba > 0.2 || tb[1] - bb > 0.2) {
            deco.quad(ta, tb, [tb[0], bb, tb[2]], [ta[0], ba, ta[2]], skirtC, null, true);
          }
        }
        if (skirtDepth != null || a.y > groundY + 1) {
          // underside so you never see through the track from below
          const wa = a.hw + (a.sh > 0.5 ? a.sh : 0), wb = b.hw + (b.sh > 0.5 ? b.sh : 0);
          const d = skirtDepth == null ? null : skirtDepth;
          // under the lowest path of a fork, or the slab would poke up through it
          const drop = (s) => (s.lift ? Math.min(...s.lift) - s.lift[0] : 0);
          const low = Math.min(drop(a), drop(b));
          const yA = (pt) => (d == null ? groundY - 0.4 : pt[1] - d + low);
          const l0 = P(a, -wa, 0, 0), r0 = P(a, wa, 0, 0), l1 = P(b, -wb, 0, 0), r1 = P(b, wb, 0, 0);
          deco.quad([l0[0], yA(l0), l0[2]], [l1[0], yA(l1), l1[2]], [r1[0], yA(r1), r1[2]], [r0[0], yA(r0), r0[2]], underC);
        }
      }
      // pillars under elevated road
      if (this.opt.pillars) {
        const pc = new THREE.Color(th.pillar || th.skirt);
        const bottom = th.pillarBottom != null ? th.pillarBottom : groundY;
        let last = -99;
        for (let i = 0; i < N; i++) {
          const s = S[i];
          if (s.gap || s.y - bottom < 4 || i - last < Math.round(26 / this.spacing)) continue;
          // no pillar through another part of the track running underneath
          let blocked = false;
          for (let j = 0; j < N && !blocked; j += 2) {
            const o = S[j];
            if (Math.abs(j - i) > 20 && Math.abs(j - i) < N - 20 && o.y < s.y - 1 && (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < (o.hw + 4) ** 2) blocked = true;
          }
          if (blocked) continue;
          last = i;
          const top = s.y - (skirtDepth || 0.5);
          deco.box(s.x, (top + bottom) / 2, s.z, 2.2, top - bottom, 2.2, s.yaw, pc);
        }
      }
      // start line (checkered)
      {
        const s = S[0];
        const cols = 10;
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < 2; r++) {
            const l0 = -s.hw + (c / cols) * s.hw * 2, l1 = -s.hw + ((c + 1) / cols) * s.hw * 2;
            const f0 = r * 1.2, f1 = (r + 1) * 1.2;
            const at = (lat, f) => { const p = P(s, lat, 0.05); return [p[0] + s.tx * f, p[1] + s.slope * f, p[2] + s.tz * f]; };
            deco.quad(at(l0, f0), at(l1, f0), at(l1, f1), at(l0, f1), (c + r) % 2 ? new THREE.Color(0x111111) : new THREE.Color(0xffffff));
          }
        }
      }

      const roadMat = new THREE.MeshLambertMaterial({ map: roadTexture(th), side: THREE.DoubleSide });
      group.add(road.mesh(roadMat));
      for (const kind in surfs) group.add(surfs[kind].mesh(new THREE.MeshLambertMaterial({ map: surfaceTexture(kind), side: THREE.DoubleSide })));
      const decoMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      group.add(deco.mesh(decoMat));
      if (glow.p.length) group.add(glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

      // things growing on the fork islands, and the obstacles
      const ISLAND_DECO = { grass: ['tree', 'tree', 'rock'], rock: ['rock', 'crystal'], candy: ['candy', 'gumdrop'], snow: ['pine', 'snowman'], sand: ['rock', 'cone'], dirt: ['tree', 'rock'], jelly: ['mushroom', 'crystal'] };
      decoSpots.forEach((d, k) => {
        const kinds = ISLAND_DECO[d.fill] || ISLAND_DECO.grass;
        const mesh = obstacleMesh(kinds[k % kinds.length], 1.4);
        mesh.position.set(d.x, d.y, d.z);
        mesh.rotation.y = k * 2.4;
        group.add(mesh);
      });
      for (const o of this.obstacles) {
        const mesh = obstacleMesh(o.type, o.r);
        mesh.position.set(o.x, o.y + (o.soft ? 0.05 : 0), o.z);
        mesh.rotation.y = this.s[o.i].yaw + (o.type === 'crate' ? o.phase : 0);
        group.add(mesh);
        o.mesh = mesh;
      }

      // boost pads: scrolling chevrons, glowing
      const padTex = chevronTexture();
      this.padTex = padTex;
      const padMat = new THREE.MeshBasicMaterial({ map: padTex, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
      const pads = new Ribbons();
      for (const bp of this.boosts) {
        for (let k = 0; k < bp.n; k++) {
          const a = this.at(bp.i0 + k), b = this.at(bp.i0 + k + 1);
          const la = this.laneLat(a.i, bp.lane), lb = this.laneLat(b.i, bp.lane);
          const v0 = k / bp.n * (bp.n * this.spacing / bp.w), v1 = (k + 1) / bp.n * (bp.n * this.spacing / bp.w);
          pads.quad(P(a, la - bp.w / 2, 0.07), P(a, la + bp.w / 2, 0.07), P(b, lb + bp.w / 2, 0.07), P(b, lb - bp.w / 2, 0.07), null, [0, v0, 1, v0, 1, v1, 0, v1]);
        }
      }
      if (this.boosts.length) group.add(pads.mesh(padMat));
      return group;
    }

    // Is the kart (sample i, lateral lat) on a boost pad?
    onBoost(i, lat) {
      for (const b of this.boosts) {
        let d = i - b.i0;
        if (d < 0) d += this.N;
        if (d >= 0 && d <= b.n) {
          if (Math.abs(lat - this.laneLat(i, b.lane)) < b.w / 2 + 0.6) return true;
        }
      }
      return false;
    }

    // Top-down drawing for the minimap & track cards. Returns a mapper world->canvas.
    drawMap(g, w, h, opts) {
      opts = opts || {};
      const B = this.bounds, pad = opts.pad || 10;
      const sx = (w - pad * 2) / (B.x1 - B.x0 || 1), sz = (h - pad * 2) / (B.z1 - B.z0 || 1);
      const sc = Math.min(sx, sz);
      const ox = (w - (B.x1 - B.x0) * sc) / 2, oz = (h - (B.z1 - B.z0) * sc) / 2;
      // x mirrored so the map matches the driver's left/right (we look down from above with +z up the screen)
      const map = (x, z) => [w - (ox + (x - B.x0) * sc), h - (oz + (z - B.z0) * sc)];
      const S = this.s;
      g.lineCap = 'round'; g.lineJoin = 'round';
      const pass = (lw, colorFn) => {
        for (let i = 0; i < this.N; i++) {
          const a = S[i], b = this.at(i + 1);
          if (a.gap) continue;
          const color = colorFn(a);
          const line = (latA, latB, width) => {
            const p0 = map(a.x + a.rx * latA, a.z + a.rz * latA), p1 = map(b.x + b.rx * latB, b.z + b.rz * latB);
            g.strokeStyle = color;
            g.lineWidth = width;
            g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
          };
          if (this.isSplit(a) && b.isl) {
            // one thinner line per path, spread a bit so the fork reads on a small map
            for (let j = 0; j <= a.isl.length; j++) {
              const pa = this.laneSpan(a, j), pb = this.laneSpan(b, j);
              line((pa[0] + pa[1]) * 0.85, (pb[0] + pb[1]) * 0.85, lw * 0.75);
            }
          } else line(0, 0, lw * (1 + a.wide * 0.9));
        }
      };
      const yr = (B.y1 - B.y0) || 1;
      pass(opts.outline || 7, () => opts.outlineColor || 'rgba(0,0,0,0.75)');
      pass(opts.line || 4, (s) => {
        if (s.surf) return '#ffd98a';
        if (!opts.heightColors) return opts.color || '#fff';
        const f = (s.y - B.y0) / yr;
        return `hsl(${200 - f * 160}, 100%, ${60 + f * 15}%)`;
      });
      const s0 = map(S[0].x, S[0].z);
      g.fillStyle = '#ff2fd6';
      g.beginPath(); g.arc(s0[0], s0[1], opts.start || 4, 0, Math.PI * 2); g.fill();
      return map;
    }
  }

  // ---------------------------------------------------------------- obstacle models (base at y = 0, size r)
  const matCache = new Map();
  function toonMat(color, emissive) {
    const key = color + ':' + (emissive || 0);
    if (!matCache.has(key)) matCache.set(key, LK.toon(color, emissive));
    return matCache.get(key);
  }
  function part(g, geo, color, x, y, z, emissive, noOutline) {
    const m = new THREE.Mesh(geo, toonMat(color, emissive));
    m.position.set(x || 0, y || 0, z || 0);
    if (!noOutline && LK.Kit && LK.Kit.OUTLINE) {
      const o = new THREE.Mesh(geo, LK.Kit.OUTLINE);
      o.scale.setScalar(1.07);
      m.add(o);
    }
    g.add(m);
    return m;
  }
  function obstacleMesh(type, r) {
    const g = new THREE.Group();
    g.name = 'obstacle ' + type;
    const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 12);
    const ball = (rad, d) => new THREE.IcosahedronGeometry(rad, d == null ? 1 : d);
    switch (type) {
      case 'tree':
        part(g, cyl(r * 0.28, r * 0.36, r * 1.8, 8), 0x7a4a22, 0, r * 0.9);
        part(g, ball(r * 1.15, 0), 0x2fbf4a, 0, r * 2.3);
        break;
      case 'pine':
        part(g, cyl(r * 0.25, r * 0.32, r * 1.2, 8), 0x7a4a22, 0, r * 0.6);
        part(g, new THREE.ConeGeometry(r * 1.15, r * 2.4, 8), 0x1f8a5a, 0, r * 2.1);
        part(g, new THREE.ConeGeometry(r * 0.75, r * 1.2, 8), 0xffffff, 0, r * 2.9);
        break;
      case 'crate': {
        const s = r * 1.6;
        part(g, new THREE.BoxGeometry(s, s, s), 0xc8853a, 0, s / 2);
        part(g, new THREE.BoxGeometry(s * 1.04, s * 0.18, s * 1.04), 0x8a5a2a, 0, s / 2, 0, 0, true);
        break;
      }
      case 'cone':
        part(g, new THREE.BoxGeometry(r * 1.8, 0.25, r * 1.8), 0xff7a1a, 0, 0.12);
        part(g, new THREE.ConeGeometry(r * 0.75, r * 2.6, 12), 0xff7a1a, 0, r * 1.4);
        part(g, cyl(r * 0.36, r * 0.48, r * 0.5), 0xffffff, 0, r * 1.25, 0, 0, true);
        break;
      case 'barrel':
        part(g, cyl(r, r, r * 2.1), 0xd8342a, 0, r * 1.05);
        part(g, cyl(r * 1.03, r * 1.03, r * 0.4), 0xffffff, 0, r * 1.05, 0, 0, true);
        break;
      case 'tyres':
        for (let k = 0; k < 3; k++) {
          const t = part(g, new THREE.TorusGeometry(r * 0.68, r * 0.32, 8, 16), k === 1 ? 0xffe81a : 0x2a2a30, 0, r * 0.32 + k * r * 0.62);
          t.rotation.x = Math.PI / 2;
        }
        break;
      case 'hay': {
        const h = part(g, cyl(r * 0.95, r * 0.95, r * 1.8, 14), 0xf2c43a, 0, r * 0.95);
        h.rotation.z = Math.PI / 2;
        part(g, cyl(r * 0.98, r * 0.98, r * 0.2, 14), 0xb8862a, 0, r * 0.95, 0, 0, true).rotation.z = Math.PI / 2;
        break;
      }
      case 'snowman':
        part(g, ball(r, 2), 0xffffff, 0, r * 0.85);
        part(g, ball(r * 0.68, 2), 0xffffff, 0, r * 2.15);
        part(g, new THREE.ConeGeometry(r * 0.14, r * 0.7, 8), 0xff8a1a, 0, r * 2.15, -r * 0.9).rotation.x = -Math.PI / 2;
        part(g, cyl(r * 0.4, r * 0.4, r * 0.6), 0x222222, 0, r * 2.95);
        break;
      case 'candy':
        part(g, cyl(r * 0.2, r * 0.2, r * 2.6, 8), 0xffffff, 0, r * 1.3);
        part(g, cyl(r, r, r * 0.4, 18), 0xff2f6a, 0, r * 3.2).rotation.x = Math.PI / 2;
        part(g, new THREE.TorusGeometry(r * 0.55, r * 0.14, 6, 18), 0xffffff, 0, r * 3.2, r * 0.22, 0, true);
        break;
      case 'gumdrop': {
        const d = part(g, new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x2fd37a, 0, 0.05, 0, 0x0a3a1a);
        d.scale.y = 1.45;
        break;
      }
      case 'mushroom':
        part(g, cyl(r * 0.38, r * 0.5, r * 1.4, 10), 0xfff0d8, 0, r * 0.7);
        part(g, new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xe83a5a, 0, r * 1.25);
        for (let k = 0; k < 4; k++) part(g, ball(r * 0.15, 1), 0xffffff, Math.cos(k * 1.57) * r * 0.62, r * 1.95, Math.sin(k * 1.57) * r * 0.62, 0, true);
        break;
      case 'crystal':
        part(g, new THREE.OctahedronGeometry(r, 0), 0x6ae8ff, 0, r * 1.3, 0, 0x125a70).scale.y = 1.7;
        part(g, new THREE.OctahedronGeometry(r * 0.5, 0), 0xc86aff, r * 0.65, r * 0.6, 0, 0x3a1a60).scale.y = 1.5;
        break;
      case 'lavarock':
        part(g, ball(r, 0), 0x2a1a18, 0, r * 0.7);
        part(g, ball(r * 0.42, 0), 0xff6a00, r * 0.35, r * 1.25, 0, 0xcc3300, true);
        break;
      case 'pillar':
        part(g, cyl(r * 0.85, r, r * 4, 10), 0xd8d0c0, 0, r * 2);
        part(g, new THREE.BoxGeometry(r * 2.3, r * 0.5, r * 2.3), 0xff2fd6, 0, r * 4.2);
        break;
      case 'mud': {
        const d = part(g, new THREE.CircleGeometry(r, 22), 0x6a4424, 0, 0.03, 0, 0, true);
        d.rotation.x = -Math.PI / 2;
        for (let k = 0; k < 5; k++) part(g, ball(r * 0.12, 1), 0x4a2a14, Math.cos(k * 1.26) * r * 0.55, 0.05, Math.sin(k * 1.26) * r * 0.55, 0, true).scale.y = 0.4;
        break;
      }
      case 'sheep':
        part(g, ball(r * 0.9, 1), 0xffffff, 0, r * 1.05).scale.set(1, 0.85, 1.2);
        part(g, ball(r * 0.42, 1), 0x222222, 0, r * 1.3, r * 1.0);
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) part(g, cyl(0.14, 0.14, r * 0.6, 6), 0x222222, x * r * 0.45, r * 0.3, z * r * 0.55, 0, true);
        break;
      case 'penguin':
        part(g, ball(r * 0.85, 2), 0x23233a, 0, r * 1.1).scale.set(1, 1.35, 1);
        part(g, ball(r * 0.65, 2), 0xffffff, 0, r * 0.95, r * 0.32, 0, true).scale.set(1, 1.3, 0.8);
        part(g, new THREE.ConeGeometry(r * 0.22, r * 0.5, 8), 0xff9a1a, 0, r * 1.75, r * 0.85, 0, true).rotation.x = Math.PI / 2;
        for (const sx of [-1, 1]) part(g, ball(r * 0.14, 1), 0xffffff, sx * r * 0.3, r * 2.0, r * 0.68, 0, true);
        break;
      case 'donut': {
        const spin = new THREE.Group();
        spin.position.y = r;
        part(spin, new THREE.TorusGeometry(r * 0.66, r * 0.36, 10, 22), 0xd88a3a, 0, 0, 0);
        part(spin, new THREE.TorusGeometry(r * 0.66, r * 0.3, 10, 22), 0xff6fc8, 0, 0, r * 0.13, 0, true);
        g.add(spin);
        g.userData.roll = spin;
        break;
      }
      case 'boulder': {
        const spin = new THREE.Group();
        spin.position.y = r * 0.92;
        part(spin, ball(r, 0), 0x8a7a6a, 0, 0, 0);
        part(spin, ball(r * 0.3, 0), 0x6a5a4a, r * 0.7, r * 0.45, 0, 0, true);
        g.add(spin);
        g.userData.roll = spin;
        break;
      }
      default: // rock
        part(g, ball(r, 0), 0x9a8a7a, 0, r * 0.65).scale.y = 0.95;
        part(g, ball(r * 0.5, 0), 0x7a6a5a, r * 0.7, r * 0.3, r * 0.2);
    }
    return g;
  }
  LK.obstacleMesh = obstacleMesh;

  // Simple triangle-soup builder (positions, vertex colors, uvs).
  class Ribbons {
    constructor() { this.p = []; this.c = []; this.uv = []; }
    quad(a, b, c, d, color, uv) {
      this.p.push(...a, ...b, ...c, ...a, ...c, ...d);
      const col = color || WHITE;
      for (let k = 0; k < 6; k++) this.c.push(col.r, col.g, col.b);
      if (uv) this.uv.push(uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]);
      else for (let k = 0; k < 6; k++) this.uv.push(0, 0);
    }
    box(x, y, z, w, h, d, yaw, color) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const pt = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
      const X = w / 2, Y = h / 2, Z = d / 2;
      const v = [pt(-X, -Y, -Z), pt(X, -Y, -Z), pt(X, Y, -Z), pt(-X, Y, -Z), pt(-X, -Y, Z), pt(X, -Y, Z), pt(X, Y, Z), pt(-X, Y, Z)];
      const f = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7]];
      for (const q of f) this.quad(v[q[0]], v[q[1]], v[q[2]], v[q[3]], color);
    }
    mesh(mat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.computeVertexNormals();
      return new THREE.Mesh(g, mat);
    }
  }
  const WHITE = new THREE.Color(1, 1, 1);
  LK.Ribbons = Ribbons;

  function roadTexture(th) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = th.road;
    g.fillRect(0, 0, 256, 256);
    const rnd = LK.rng(7);
    for (let i = 0; i < 2600; i++) {
      const v = rnd() < 0.5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${0.04 + rnd() * 0.06})`;
      g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
    }
    g.fillStyle = th.roadLine || 'rgba(255,255,255,0.85)';
    g.fillRect(6, 0, 6, 256);
    g.fillRect(244, 0, 6, 256);
    g.fillStyle = th.roadDash || 'rgba(255,255,255,0.55)';
    g.fillRect(125, 0, 6, 80);
    g.fillRect(125, 128, 6, 80);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  // open-area ground: speckles + a few bigger blobs, no lane lines
  const SURFACES = {
    dirt: ['#a8743f', '#7a4f28', '#c89058'], sand: ['#efc574', '#d6a452', '#ffe0a0'], grass: ['#5cc246', '#3f9a32', '#86e05a'],
    ice: ['#a8e4ff', '#e8fbff', '#74c4f0'], snow: ['#eef7ff', '#cfe4f8', '#ffffff'], candy: ['#ff9ad0', '#ffd0ea', '#d860b0'],
    rock: ['#4a3a36', '#33242a', '#6a524a'], jelly: ['#8a5ad8', '#5ae0a0', '#b884ff'], cloud: ['#e8ecff', '#c4ccff', '#ffffff'],
  };
  function surfaceTexture(kind) {
    const pal = SURFACES[kind] || SURFACES.dirt;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);
    const rnd = LK.rng(11);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = pal[1 + (i % 2)];
      const r = i < 36 ? 6 + rnd() * 9 : 1 + rnd() * 2.4;
      g.globalAlpha = i < 36 ? 0.35 : 0.6;
      g.beginPath(); g.arc(rnd() * 256, rnd() * 256, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  function chevronTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,90,0,0.85)';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#ffee44';
    g.lineWidth = 9;
    g.lineJoin = 'miter';
    for (const y of [10, 42]) {
      g.beginPath(); g.moveTo(8, y + 18); g.lineTo(32, y); g.lineTo(56, y + 18); g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  LK.Track = Track;
  const cache = new Map();
  LK.getTrack = function (id) {
    if (!cache.has(id)) cache.set(id, new Track(LK.tracks.find((t) => t.id === id)));
    return cache.get(id);
  };
})(window.LK);

// CLOUD COASTER - a floating sky roller coaster: lift hill, banked hairpin crest, big drop,
// rainbow no-rails S-bends, a gap jump that flies over the road below, a 1.75-turn double helix down,
// whose exit passes low under the jump and curls right into the start straight (the lap's low point).
'use strict';
(function () {
  // ---- turtle: the road is drawn as lines and arcs (deg > 0 = right turn), one point every ~25 m
  const P = [], M = {};
  const D = Math.PI / 180;
  let x = 0, z = 0, y = 11, h = 0, W = null;
  const push = (opt) => {
    const e = Object.assign({}, opt || {});
    if (W && e.w == null) e.w = W;
    P.push([+x.toFixed(2), +z.toFixed(2), +y.toFixed(2), e]);
  };
  const tag = (opt) => { if (opt) Object.assign(P[P.length - 1][3], opt); };
  const mark = (name) => { M[name] = P.length - 1; };
  function line(len, dy, opt, step) {
    tag(opt);
    const n = Math.max(1, Math.ceil(len / (step || 26)));
    for (let k = 1; k <= n; k++) {
      x += Math.cos(h * D) * len / n; z += Math.sin(h * D) * len / n; y += dy / n;
      push(k < n ? opt : null);
    }
  }
  function arc(r, deg, dy, opt) {
    tag(opt);
    const n = Math.max(2, Math.ceil((r * Math.abs(deg) * D) / 24));
    const da = deg / n, ch = 2 * r * Math.sin((Math.abs(da) * D) / 2);
    for (let k = 1; k <= n; k++) {
      h += da / 2;
      x += Math.cos(h * D) * ch; z += Math.sin(h * D) * ch; y += dy / n;
      h += da / 2;
      push(k < n ? opt : null);
    }
  }

  push();                                   // 0: start / finish (the low point of the lap)
  line(80, 6);                              // start straight, already climbing a little
  mark('sweep');
  arc(40, -90, 8, { bank: 1.4 });           // left sweeper onto the lift hill
  mark('lift');
  line(92, 21);                             // LIFT HILL (23%)
  mark('hairpin');
  arc(36, 180, 4, { bank: 1.9, w: 17 });    // banked hairpin over the crest
  mark('crest');
  line(16, -1);                             // crest: float!
  mark('drop');
  line(100, -22);                           // THE BIG DROP
  mark('dropEnd');
  arc(32, 90, -1, { bank: 1.6 });           // banked right at the bottom
  mark('rainbow');
  W = 18;                                   // rainbow road, no rails: wide but open
  arc(40, -32, 2, { wall: false });
  mark('sMid');
  arc(40, 64, 3, { wall: false });
  arc(40, -32, 2, { wall: false });
  mark('rainbowEnd');
  W = null;
  // run-in to the jump, then the helix; its exit drops under the jump and curls into the start
  const HR = 26, R = 30, LS = 24;
  const xEntry = -R - LS - HR;              // helix entry point (south point of its circle)
  const run = x - xEntry - 24 - 16 - 20;
  mark('hump');
  line(run * 0.5, 4, null, 20);             // camel hump: float again
  line(run * 0.5, -3, null, 20);
  mark('ramp');
  line(24, 5, { ramp: true }, 99);          // ramp up to the lip
  mark('lip');
  line(16, -6, { gap: true, wall: false }, 99); // GAP: fly over the road below
  mark('land');
  line(20, -0.5);
  mark('helix');
  W = 15;
  const yExit = 12;
  arc(HR, -630, yExit - y, { bank: 1.7 });  // double helix down: 1.75 turns
  W = null;
  mark('helixEnd');
  line(z - R, -0.5);                        // low pass under the jump
  mark('final');
  arc(R, 90, -0.5, { bank: 1.4 });          // curl right into the start
  line(LS, 11 - y);  if (Math.hypot(P[P.length - 1][0], P[P.length - 1][1]) < 3) P.pop(); // the loop closes on point 0

  LK.registerTrack({
    id: 'cloud-coaster',
    order: 3,
    name: 'CLOUD COASTER',
    blurb: 'Lift hill, big drop, double helix. Hold on to your hat!',
    difficulty: 3,
    seed: 33,
    theme: {
      sky: [0x3a4cff, 0xa8e0ff, 0xffffff],
      fog: 0xd2f0ff, fogNear: 240, fogFar: 850,
      ground: null,
      road: '#3a3a6a',
      roadLine: 'rgba(25,247,255,0.95)',
      roadDash: 'rgba(255,255,255,0.6)',
      shoulder: 0xffffff,
      kerb: [0x19f7ff, 0xffffff],
      wall: [0x19f7ff, 0xff2fd6],
      wallHeight: 1.0,
      skirt: 0xffffff, under: 0xb8c8f0,
      pillar: 0xffffff, pillarBottom: -28,
      gate: 0xff2fd6, gateBanner: '#2a0055',
      hemi: [0xffffff, 0x8899ff], hemiIntensity: 0.85,
      killY: -20,
    },
    defaults: { width: 16, shoulder: 0, wall: true, bank: 1.2, skirt: 1.6, pillars: true },
    points: P,
    areas: [
      // a wide cloud deck on the lift hill
      { at: 0.138, len: 74, width: 32, surf: 'cloud', obstacles: ['crate', 'barrel', 'crate', 'tyres'], count: 5 },
    ],
    forks: [
      // the big drop splits: two chutes, one dips under the other
      { at: 0.322, len: 92, lanes: [9, 9], island: 6, lift: [0, 3.5], fill: 'void' },
    ],
    boosts: [
      { cp: M.drop, shift: 10, lane: 0, len: 10 },        // down the big drop
      { cp: M.ramp, shift: -6, lane: 0, len: 9 },         // foot of the jump ramp
      { cp: M.helixEnd, shift: 4, lane: 0.4, len: 8 },    // out of the helix into the low pass
    ],
    coins: [
      { cp: M.lift, shift: 6, lane: 0.6, n: 6, gap: 4 },          // up the lift hill, right edge
      { cp: M.hairpin, shift: 14, lane: 0.7, n: 6, gap: 4 },      // tight inside of the hairpin
      { cp: M.drop, shift: 36, lane: 0, n: 8, gap: 5 },           // straight down the drop after the pad
      { cp: M.sMid, shift: -10, lane: 0.75, n: 6, gap: 4 },      // outer edge of the rail-free S: risky!
      { cp: M.sMid, shift: 30, lane: -0.75, n: 6, gap: 4 },
      { cp: M.helix, shift: 60, lane: -0.7, n: 8, gap: 5 },       // helix inside line
      { cp: M.helix, shift: 220, lane: -0.7, n: 8, gap: 5 },
      { cp: M.final, shift: 10, lane: 0.6, n: 6, gap: 4 },       // inside of the last bend
    ],
    itemBoxes: [
      { cp: M.sweep, shift: -30 },          // after the start
      { cp: M.dropEnd, shift: 4 },          // mid-lap, bottom of the drop
      { cp: M.helixEnd, shift: 24 },        // low pass, before the last section
    ],
    scenery(ctx) { scenery(ctx, M); },
  });

  // ------------------------------------------------------------------ scenery
  function scenery(ctx, M) {
    const { THREE, rand, track } = ctx;
    const S = track.s, N = track.N;
    const sampleAt = (cp) => track.nearestSample(track.ctrl[cp].v);
    const RAIN = [0xff3b3b, 0xff9a1a, 0xffe81a, 0x3bdc4a, 0x2fa8ff, 0x9a4bff];

    // sea of clouds far below (plane + instanced puffs)
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), ctx.lambert(0xffffff, 0x8899bb));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -30;
    ctx.add(sea);
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);
    const puffMat = ctx.toon(0xffffff);
    const seaPuffs = [];
    for (let i = 0; i < 160; i++) {
      const a = rand(0, Math.PI * 2), d = rand(40, 650), s = rand(8, 22);
      seaPuffs.push({ x: 40 + Math.cos(a) * d, y: rand(-32, -24), z: Math.sin(a) * d, sv: [s * 1.6, s * 0.6, s] , ry: rand(0, 6) });
    }
    ctx.instanced(puffGeo, puffMat, seaPuffs);

    // bobbing fluffy clouds around the track (one instanced mesh, animated)
    const clouds = [];
    for (let tries = 0; tries < 200 && clouds.length < 30; tries++) {
      const cx = rand(-300, 400), cz = rand(-350, 350);
      if (!ctx.free(cx, cz, 25)) continue;
      clouds.push({ x: cx, y: rand(15, 85), z: cz, s: rand(3, 6), ph: rand(0, 6), sp: rand(0.2, 0.5) });
    }
    const PER = 4;
    const cm = new THREE.InstancedMesh(puffGeo, puffMat, clouds.length * PER);
    ctx.add(cm);
    const o3 = new THREE.Object3D();
    const offs = [[-1.4, 0, 0, 1.3], [0, 0.5, 0.3, 1.7], [1.5, 0.1, -0.2, 1.25], [0.4, -0.3, 1, 1.1]];
    const placeClouds = (t) => {
      clouds.forEach((c, i) => {
        const by = Math.sin(t * c.sp + c.ph) * 2.5, sq = 1 + Math.sin(t * c.sp * 2 + c.ph) * 0.06;
        offs.forEach((f, k) => {
          o3.position.set(c.x + f[0] * c.s, c.y + by + f[1] * c.s, c.z + f[2] * c.s);
          o3.scale.set(f[3] * c.s * sq, f[3] * c.s / sq, f[3] * c.s);
          o3.updateMatrix();
          cm.setMatrixAt(i * PER + k, o3.matrix);
        });
      });
      cm.instanceMatrix.needsUpdate = true;
    };
    placeClouds(0);
    ctx.onTick((t) => placeClouds(t));

    // RAINBOW ROAD: colour stripes painted on the rail-free S-bends, the colours run along
    {
      const i0 = sampleAt(M.rainbow), i1 = sampleAt(M.rainbowEnd);
      const pos = [], idx = [];
      const BANDS = 6;
      for (let i = i0; i <= i1 + 1; i++) {
        const s = S[i % N];
        for (let b = 0; b <= BANDS; b++) {
          const lat = -s.hw * 0.92 + (b / BANDS) * s.hw * 1.84;
          pos.push(s.x + s.rx * lat, s.y + lat * s.sb + 0.05, s.z + s.rz * lat);
        }
      }
      const rows = i1 + 1 - i0 + 1;
      // separate vertices per band so each band has a flat colour: duplicate the grid per band
      const p2 = [], col = [], bandOf = [];
      for (let r = 0; r < rows - 1; r++) {
        for (let b = 0; b < BANDS; b++) {
          const v = (rr, bb) => pos.slice(((r + rr) * (BANDS + 1) + b + bb) * 3, ((r + rr) * (BANDS + 1) + b + bb) * 3 + 3);
          const q = [v(0, 0), v(0, 1), v(1, 1), v(0, 0), v(1, 1), v(1, 0)];
          for (const p of q) { p2.push(...p); col.push(1, 1, 1); bandOf.push(b + r); }
        }
      }
      void idx;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3));
      const ca = new THREE.Float32BufferAttribute(col, 3);
      g.setAttribute('color', ca);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      // road paint, 5 cm over the asphalt: part of the road, so it goes in the track's own group (ground-check skips it)
      if (track.group) track.group.add(m); else ctx.add(m);
      const cc = RAIN.map((c) => new THREE.Color(c));
      let shift = -1;
      ctx.onTick((t) => {
        const sh = Math.floor(t * 6);
        if (sh === shift) return;
        shift = sh;
        for (let k = 0; k < bandOf.length; k++) {
          const c = cc[(((bandOf[k] - sh) % 6) + 6) % 6];
          ca.array[k * 3] = c.r; ca.array[k * 3 + 1] = c.g; ca.array[k * 3 + 2] = c.b;
        }
        ca.needsUpdate = true;
      });
    }

    // rainbow arches: over the top of the big drop and at the start of the rainbow road
    const arch = (cp, shiftM, span) => {
      const s = S[(sampleAt(cp) + Math.round(shiftM / track.spacing) + N) % N];
      const grp = new THREE.Group();
      RAIN.forEach((c, k) => {
        const tor = new THREE.Mesh(new THREE.TorusGeometry(span - k * 1.1, 0.55, 6, 28, Math.PI), ctx.toon(c));
        grp.add(tor);
      });
      grp.position.set(s.x, s.y - 1, s.z);
      grp.rotation.y = s.yaw;
      ctx.add(grp);
      ctx.onTick((t) => { const k = 1 + Math.sin(t * 3) * 0.03; grp.scale.set(k, k, 1); });
    };
    arch(M.drop, 2, 16);
    arch(M.rainbow, 8, 17);

    // spinning star rings over the jump
    {
      const lip = S[sampleAt(M.lip)], land = S[sampleAt(M.land)];
      const ringMat = ctx.toon(0xffe81a, 0x664400);
      for (let k = 0; k < 3; k++) {
        const f = (k + 0.5) / 3;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 0.6, 8, 28), ringMat);
        ring.position.set(LK.lerp(lip.x, land.x, f) + (lip.x - land.x) * 0.4, Math.max(lip.y, land.y) + 7, LK.lerp(lip.z, land.z, f));
        ring.rotation.y = lip.yaw;
        ctx.add(ring);
        ctx.onTick((t) => { ring.rotation.z = t * (0.8 + k * 0.4); ring.scale.setScalar(1 + Math.sin(t * 4 + k) * 0.05); });
      }
      ctx.sign('JUMP!', lip.x - lip.rz * 0 + lip.tx * -30 + lip.rx * 12, lip.y + 6, lip.z + lip.tz * -30 + lip.rz * 12, lip.yaw + Math.PI, 10, 3.4, '#ffe81a', '#ff2fd6');
    }

    // carousel pole in the middle of the helix: candy stripes, spinning roof, swinging balloons
    {
      const s0 = S[sampleAt(M.helix)];
      const cx = s0.x - s0.rx * HR, cz = s0.z - s0.rz * HR; // helix turns left: centre on the left
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 80, 12), ctx.toon(0xffffff));
      pole.position.set(cx, 8, cz);
      ctx.add(pole);
      const stripes = [];
      for (let k = 0; k < 9; k++) stripes.push({ x: cx, y: -26 + k * 8.5, z: cz, s: 1, color: k % 2 ? 0xff2fd6 : 0x19f7ff });
      ctx.instanced(new THREE.CylinderGeometry(2.45, 2.45, 3, 12), ctx.toon(0xffffff), stripes);
      const top = new THREE.Group();
      top.position.set(cx, 50, cz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(12, 8, 12), ctx.toon(0xff2fd6));
      roof.position.y = 4;
      top.add(roof);
      const flag = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), ctx.toon(0xffe81a));
      flag.position.y = 9;
      top.add(flag);
      const balloonGeo = new THREE.SphereGeometry(1.8, 10, 8);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const b = new THREE.Mesh(balloonGeo, ctx.toon(RAIN[k % 6]));
        b.position.set(Math.cos(a) * 11, -3, Math.sin(a) * 11);
        top.add(b);
      }
      ctx.add(top);
      ctx.onTick((t) => { top.rotation.y = t * 0.7; top.position.y = 50 + Math.sin(t * 1.3) * 0.8; });
    }

    // hot air balloons drifting and bobbing
    const envGeo = new THREE.SphereGeometry(6, 14, 10);
    const coneGeo = new THREE.ConeGeometry(4.2, 4, 12); coneGeo.rotateX(Math.PI);
    const basketGeo = new THREE.BoxGeometry(2.4, 1.8, 2.4);
    const balloons = [];
    for (let tries = 0; tries < 100 && balloons.length < 8; tries++) {
      const bx = rand(-250, 350), bz = rand(-300, 300);
      if (!ctx.free(bx, bz, 30)) continue;
      const g = new THREE.Group();
      const env = new THREE.Mesh(envGeo, ctx.toon(RAIN[balloons.length % 6]));
      env.scale.set(1, 1.15, 1);
      g.add(env);
      const cone = new THREE.Mesh(coneGeo, env.material); cone.position.y = -7.5; g.add(cone);
      const basket = new THREE.Mesh(basketGeo, ctx.toon(0x8a5a2a)); basket.position.y = -12; g.add(basket);
      const by = rand(30, 75);
      g.position.set(bx, by, bz);
      ctx.add(g);
      balloons.push({ g, bx, by, bz, ph: rand(0, 6) });
    }
    ctx.onTick((t) => balloons.forEach((b) => {
      b.g.position.set(b.bx + Math.sin(t * 0.08 + b.ph) * 20, b.by + Math.sin(t * 0.6 + b.ph) * 3, b.bz + Math.cos(t * 0.07 + b.ph) * 20);
      b.g.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.06;
    }));

    // floating islands with lolly trees and spinning pinwheels
    const isl = [], tops = [], tr = [];
    const pins = [];
    for (let tries = 0; tries < 120 && isl.length < 8; tries++) {
      const a = rand(0, Math.PI * 2), d = rand(220, 340);
      const ix = 40 + Math.cos(a) * d, iz = Math.sin(a) * d, iy = rand(-5, 45), r = rand(16, 26);
      if (!ctx.free(ix, iz, r + 10)) continue;
      isl.push({ x: ix, y: iy - 12, z: iz, sv: [r, 30, r], rx: Math.PI, color: 0x9a7a5a });
      tops.push({ x: ix, y: iy + 1, z: iz, sv: [r, 1, r], color: 0x6fe05a });
      for (let k = 0; k < 4; k++) tr.push({ x: ix + rand(-r * 0.6, r * 0.6), y: iy + 1.5, z: iz + rand(-r * 0.6, r * 0.6), s: rand(0.9, 1.5) });
      pins.push({ x: ix, y: iy + 1.5, z: iz });
    }
    ctx.instanced(new THREE.ConeGeometry(1, 1, 7), ctx.lambert(0xffffff), isl);
    ctx.instanced(new THREE.CylinderGeometry(1, 1, 2, 7), ctx.toon(0xffffff), tops);
    ctx.trees(tr, 'lolly', { trunk: 0xffffff, crown: [0xff2fd6, 0x19f7ff, 0xffe81a, 0x9a4bff] });
    const bladeGeo = new THREE.BoxGeometry(1, 7, 0.3); bladeGeo.translate(0, 3.5, 0);
    pins.forEach((p, i) => {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 14, 6), ctx.toon(0xffffff));
      stick.position.set(p.x, p.y + 7, p.z);
      ctx.add(stick);
      const wheel = new THREE.Group();
      wheel.position.set(p.x, p.y + 14, p.z + 0.6);
      for (let k = 0; k < 4; k++) {
        const bl = new THREE.Mesh(bladeGeo, ctx.toon(RAIN[(k + i) % 6]));
        bl.rotation.z = (k * Math.PI) / 2;
        wheel.add(bl);
      }
      wheel.rotation.y = Math.atan2(-p.x, -p.z);
      ctx.add(wheel);
      ctx.onTick((t) => { wheel.children.forEach((c, k) => { c.rotation.z = (k * Math.PI) / 2 + t * (2 + (i % 3)); }); });
    });

    // a smiling blimp circling the whole park
    {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 10), ctx.toon(0xffe81a));
      body.scale.set(2.4, 1, 1);
      g.add(body);
      for (const sy of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 7), ctx.toon(0xff2fd6));
        fin.position.set(-17, 0, sy * 4);
        fin.rotation.y = sy * 0.4;
        g.add(fin);
      }
      const gondola = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 3), ctx.toon(0x19f7ff));
      gondola.position.y = -8.5;
      g.add(gondola);
      const banner = ctx.sign('WHEEE!', 0, 0, 0, 0, 18, 5, '#ff2fd6', '#ffe81a');
      ctx.root.remove(banner);
      banner.position.set(0, 0, 8.2);
      g.add(banner);
      ctx.add(g);
      ctx.onTick((t) => {
        const a = t * 0.05;
        g.position.set(50 + Math.cos(a) * 280, 95 + Math.sin(t * 0.4) * 3, Math.sin(a) * 280);
        g.rotation.y = -a - Math.PI / 2;
      });
    }

    // floating sparkle stars along the rail-free section (instanced, twinkling)
    {
      const i0 = sampleAt(M.rainbow), i1 = sampleAt(M.rainbowEnd);
      const items = [];
      for (let i = i0; i <= i1; i += 6) {
        const s = S[i];
        for (const side of [-1, 1]) items.push({ x: s.x + s.rx * side * (s.hw + 5), y: s.y + 3, z: s.z + s.rz * side * (s.hw + 5), s: 1, color: RAIN[(i + side + 6) % 6] });
      }
      const sm = ctx.instanced(new THREE.OctahedronGeometry(1.2, 0), ctx.toon(0xffffff), items);
      if (sm) {
        const o = new THREE.Object3D();
        ctx.onTick((t) => {
          items.forEach((it, k) => {
            o.position.set(it.x, it.y + Math.sin(t * 2 + k) * 0.8, it.z);
            o.rotation.set(0, t * 2 + k, 0);
            o.scale.setScalar(1 + Math.sin(t * 5 + k) * 0.25);
            o.updateMatrix();
            sm.setMatrixAt(k, o.matrix);
          });
          sm.instanceMatrix.needsUpdate = true;
        });
      }
      const s = S[i0];
      ctx.sign('NO RAILS!', s.x + s.rx * (s.hw + 8) + s.tx * 20, s.y + 6, s.z + s.rz * (s.hw + 8) + s.tz * 20, s.yaw + Math.PI, 14, 4, '#ff2fd6', '#ffe81a');
    }
    const hs = S[sampleAt(M.helix)];
    ctx.sign('SPIRAL!', hs.x + hs.rx * 14, hs.y + 7, hs.z + hs.rz * 14, hs.yaw + Math.PI, 12, 4, '#19f7ff', '#2a0055');
  }
})();

// FROSTY PEAKS - snowy mountain: two switchbacks up, an ice cave, a ski-jump gap, then a corkscrew
// down that passes under its own entry, a fast banked descent and a wiggly ice-river run home.
// See CLAUDE.md in this folder for the design notes.
'use strict';
(function () {
  const P = [];
  const M = {}; // named control points (index into P)
  const pt = (x, z, y, o, name) => { if (name) M[name] = P.length; P.push([x, z, y, o || {}]); };
  // arc of control points around (cx, cz), angles in degrees (a0 -> a1, both included unless skipFirst)
  function arc(cx, cz, r, a0, a1, steps, y0, y1, o, name, skipFirst) {
    for (let k = skipFirst ? 1 : 0; k <= steps; k++) {
      const a = ((a0 + ((a1 - a0) * k) / steps) * Math.PI) / 180;
      pt(cx + Math.cos(a) * r, cz + Math.sin(a) * r, y0 + ((y1 - y0) * k) / steps, Object.assign({}, o), name && k === (skipFirst ? 1 : 0) ? name : null);
    }
  }

  // --- start straight (heading +x)
  pt(0, 0, 6, {}, 'start');
  pt(35, 0, 4);
  pt(70, 0, 2.5, {}, 'box1');
  pt(100, 0, 3.5);
  // --- switchback 1 (turns towards +z), climbing. Tight on purpose: everyone brakes the same here.
  arc(126, 21, 20, -90, 90, 6, 4.5, 11, { bank: 1.1, w: 17 }, 'hp1');
  pt(94, 41, 13);
  pt(60, 40, 15, {}, 'leg2');
  // --- switchback 2 (the other way), climbing
  arc(30, 61, 20, -90, -270, 6, 16.5, 22, { bank: 1.1, w: 17 }, 'hp2');
  // --- ice cave straight, then the ski jump
  pt(54, 82, 23, {}, 'cave');
  pt(74, 82, 24);
  pt(94, 82, 24, { ramp: true }, 'ramp');
  pt(120, 82, 29.5, { gap: true, wall: false }, 'lip');
  pt(131, 82, 23, { ramp: true }, 'land'); // straight landing pad
  pt(160, 80, 23.5);
  // --- corkscrew: one full tight turn down around (182, 60), passing under the road it came in on
  arc(182, 60, 20, 90, -270, 12, 22, 10, { bank: 0, w: 17 }, 'helix');
  // --- fast banked descent to the south
  pt(206, 80, 9, {}, 'exit');
  pt(230, 72, 8.5);
  pt(246, 50, 8, { bank: 1.3 });
  pt(250, 22, 9.5, { bank: 1.3 }, 'crest1');
  pt(246, -8, 6.5, {}, 'box2');
  pt(230, -32, 6, { bank: 1.3 });
  pt(202, -46, 5, { bank: 1.3 });
  // --- ice-river run home: big sweepers with bumps
  pt(160, -50, 7, {}, 'bump1');
  pt(132, -47, 4);
  pt(104, -49, 6.5, {}, 'bump2');
  pt(76, -51, 3.5);
  pt(48, -48, 5.5, {}, 'box3');
  pt(18, -47, 3);
  pt(-12, -45, 2.8);
  // --- last hairpin back to the start (starts at 3.6 m: lower, its banked outer edge went under the snow)
  arc(-44, -22.5, 20, -90, -270, 6, 3.8, 6, { bank: 1.1, w: 17 }, 'last');

  LK.registerTrack({
    id: 'frosty-peaks',
    order: 6,
    name: 'FROSTY PEAKS',
    blurb: 'Switchbacks, an ice cave, a ski jump and a corkscrew down.',
    difficulty: 2,
    seed: 66,
    theme: {
      sky: [0x4a7cff, 0xd8f0ff, 0xffffff],
      fog: 0xe4f4ff, fogNear: 200, fogFar: 720,
      ground: 0xf4fbff, groundY: 0,
      road: '#5a6a8a',
      roadLine: 'rgba(255,255,255,0.95)',
      roadDash: 'rgba(160,230,255,0.75)',
      shoulder: 0xe8f6ff,
      kerb: [0xff3a5a, 0xffffff],
      wall: [0x5ad0ff, 0xffffff],
      wallHeight: 1.1,
      skirt: 0xcfe6f6, under: 0x9ab8d6,
      pillar: 0xa8dcff, pillarBottom: 0,
      gate: 0x3ab8ff, gateBanner: '#0a2a5a',
      hemi: [0xffffff, 0x8ab0d8], hemiIntensity: 0.85, sun: 0xfff4e0, sunIntensity: 0.8,
      killY: -10,
    },
    defaults: { width: 16, shoulder: 3, wall: true, bank: 1.2, skirt: 3, pillars: true },
    points: P,
  areas: [
    // the frozen lake: wide, slippery, full of penguins
    { at: 0.807, len: 112, width: 34, surf: 'ice', obstacles: ['penguin', 'snowman', 'penguin', 'pine'], count: 6 },
  ],
  forks: [
    // the mountain path splits around a snow ridge
    { at: 0.165, len: 86, lanes: [9, 9], island: 7, lift: [0, 4], fill: 'snow', hazards: { lane: 0, type: 'snowman', n: 2 } },
  ],
    boosts: [
      { cp: M.ramp, shift: -6, lane: 0, len: 9 },
      { cp: M.hp1 + 6, shift: 2, lane: 0, len: 8 },     // out of switchback 1
      { cp: M.hp2 + 6, shift: 2, lane: 0, len: 8 },    // out of switchback 2, into the cave
      { cp: M.exit, shift: -8, lane: 0, len: 10 },
      { cp: M.bump2, shift: 10, lane: -0.4, len: 8 },
      { cp: M.last + 6, shift: 0, lane: 0, len: 8 },
    ],
    coins: [
      { cp: M.hp1 + 3, shift: -8, lane: 0.65, n: 6, gap: 3 },    // tight inside of switchback 1
      { cp: M.hp2 + 3, shift: -8, lane: -0.65, n: 6, gap: 3 },   // tight inside of switchback 2
      { cp: M.ramp, shift: 4, lane: 0, n: 5, gap: 3 },           // up the ski-jump ramp
      { cp: M.helix + 4, shift: 0, lane: -0.7, n: 8, gap: 4 },   // inside rail of the corkscrew
      { cp: M.crest1, shift: -6, lane: 0.6, n: 6, gap: 3 },      // outside of the fast banked bend
      { cp: M.bump1, shift: -4, lane: 0, n: 6, gap: 3 },         // over the first bump
      { cp: M.last + 3, shift: -6, lane: 0.6, n: 6, gap: 3 },    // inside of the last hairpin
    ],
    itemBoxes: [
      { cp: M.box1, shift: 0 },   // after the start
      { cp: M.cave + 1, shift: 0 }, // mid-lap, in the ice cave
      { cp: M.box2, shift: 0 },   // after the corkscrew
      { cp: M.box3, shift: 0 },   // before the last section
    ],
    scenery(ctx) {
      const { THREE, rand, track } = ctx;
      const S = track.s, N = track.N;
      const near = (cp) => track.nearestSample(new THREE.Vector3(P[cp][0], P[cp][2], P[cp][1]));

      // --- snowy peaks around (cone + snow cap)
      const capMat = ctx.lambert(0xffffff);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + rand(-0.1, 0.1), d = rand(330, 560);
        const x = 100 + Math.cos(a) * d, z = 20 + Math.sin(a) * d;
        const r = rand(50, 110), h = rand(90, 230);
        ctx.mountain(x, z, r, h, [0x6a7fa8, 0x7a8fb8, 0x5a6c94][i % 3], 0);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 7, 1), capMat);
        cap.position.set(x, h - h * 0.21 - 0.4, z);
        ctx.add(cap);
      }
      // the big peak the switchbacks climb (inside the first switchback area)
      ctx.mountain(60, 215, 70, 120, 0x7a8fb8, 0);
      // snow mounds and rocks near the track
      ctx.scatter(20, 40, 300, 6, (x, z) => ctx.mountain(x, z, rand(3, 8), rand(2, 5), 0xffffff, 0));
      // snowy pine forest
      const pines = [];
      ctx.scatter(170, 30, 330, 5, (x, z) => pines.push({ x, z, s: rand(0.9, 1.8) }));
      ctx.trees(pines, 'pine', { trunk: 0x6a4a2a, crown: [0x2f7a5a, 0x3a8f6a, 0xe8f6ff, 0x266a4c] });

      // --- ice cave: arches + icicles + pulsing crystals along the cave straight
      const iCave0 = near(M.hp2 + 6) + 4, iCave1 = near(M.ramp) - 2;
      const arches = [], icicles = [], crystals = [];
      for (let i = iCave0; i < iCave1; i += 3) {
        const s = S[i % N];
        const R = s.hw + s.sh + 1.5;
        arches.push({ x: s.x, y: s.y - 0.5, z: s.z, ry: s.yaw, s: 1 });
        for (let k = 0; k < 3; k++) {
          const lat = rand(-R * 0.8, R * 0.8);
          const top = Math.sqrt(Math.max(0, R * R - lat * lat)) - 0.5;
          icicles.push({ x: s.x + s.rx * lat, y: s.y + top - 1.2, z: s.z + s.rz * lat, rx: Math.PI, s: rand(0.7, 1.4) });
        }
        if (i % 6 === 0) for (const side of [-1, 1]) {
          const lat = side * (R - 0.5);
          crystals.push({ x: s.x + s.rx * lat, y: s.y + 0.8, z: s.z + s.rz * lat, ry: rand(0, 6), rz: side * 0.3, s: rand(0.8, 1.4) });
        }
      }
      const R0 = S[iCave0].hw + S[iCave0].sh + 1.5;
      const archMat = new THREE.MeshLambertMaterial({ color: 0x9fe4ff, emissive: 0x1a4a6a, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
      ctx.instanced(new THREE.TorusGeometry(R0, 1.3, 6, 20, Math.PI), archMat, arches);
      const ice = ctx.toon(0xd8f6ff, 0x2a6a8a);
      ctx.instanced(new THREE.ConeGeometry(0.45, 2.4, 5), ice, icicles);
      const crystalMat = new THREE.MeshLambertMaterial({ color: 0x7af0ff, emissive: 0x2aa8ff });
      ctx.instanced(new THREE.OctahedronGeometry(1.1, 0), crystalMat, crystals);
      ctx.onTick((t) => { crystalMat.emissive.setHSL(0.55 + Math.sin(t * 1.7) * 0.08, 1, 0.35 + Math.sin(t * 3) * 0.15); });
      { const s = S[iCave0]; ctx.sign('ICE CAVE', s.x - s.tx * 2, s.y + R0 + 1.5, s.z - s.tz * 2, s.yaw + Math.PI, 14, 3.5, '#3ab8ff', '#ffffff'); }

      // --- ski jump: flags + spinning snowflake rings over the gap
      const lipI = near(M.lip), landI = near(M.land);
      const sL = S[lipI];
      ctx.sign('SKI JUMP!', sL.x - sL.tx * 30, sL.y + 9, sL.z - sL.tz * 30 + 14, sL.yaw + Math.PI, 14, 4, '#ff3a5a', '#ffffff');
      for (let k = 0; k < 3; k++) {
        const s = S[(lipI + Math.round((landI - lipI) * (k + 0.5) / 3)) % N];
        const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.5, 6, 24), ctx.toon(k === 1 ? 0xff3a5a : 0x5ad0ff, 0x223355));
        ring.position.set(s.x, s.y + 9, s.z);
        ring.rotation.y = s.yaw;
        ctx.add(ring);
        ctx.onTick((t) => { ring.rotation.z = t * (0.8 + k * 0.4); });
      }
      const flagPole = [], flagCloth = [];
      for (const side of [-1, 1]) for (const i of [lipI - 6, lipI - 1]) {
        const s = S[(i + N) % N], lat = side * (s.hw + 1.2);
        flagPole.push({ x: s.x + s.rx * lat, y: s.y, z: s.z + s.rz * lat, s: 1 });
        flagCloth.push({ s, lat, i });
      }
      ctx.instanced(new THREE.CylinderGeometry(0.15, 0.15, 6, 5).translate(0, 3, 0), ctx.toon(0xffffff), flagPole);
      const flags = flagCloth.map((f, k) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4).translate(1.1, 0, 0), new THREE.MeshLambertMaterial({ color: k % 2 ? 0xff3a5a : 0xffe81a, side: THREE.DoubleSide }));
        m.position.set(f.s.x + f.s.rx * f.lat, f.s.y + 5.2, f.s.z + f.s.rz * f.lat);
        ctx.add(m);
        return m;
      });
      ctx.onTick((t) => flags.forEach((m, k) => { m.rotation.y = Math.sin(t * 4 + k) * 0.6 + k; }));

      // --- snowmen watching (bounce + head turn)
      const snowMat = ctx.toon(0xffffff), carrotMat = ctx.toon(0xff7a1a), coalMat = ctx.toon(0x222222);
      const hatMat = ctx.toon(0x222244), scarfCols = [0xff3a5a, 0x3ab8ff, 0x3ad86a, 0xffd21a].map((c) => ctx.toon(c));
      const ballGeo = new THREE.SphereGeometry(1, 10, 8), noseGeo = new THREE.ConeGeometry(0.18, 0.9, 6), eyeGeo = new THREE.SphereGeometry(0.11, 6, 4);
      const hatGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.9, 10), brimGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.1, 12), scarfGeo = new THREE.TorusGeometry(0.75, 0.18, 6, 12);
      const watchers = [];
      const spots = [M.hp1 + 3, M.hp2 + 3, M.land, M.helix + 6, M.crest1, M.bump2, M.last + 3, M.box1 - 1, M.helix + 9, M.box3];
      spots.forEach((cp, n) => {
        const s = S[near(cp)];
        for (const side of n % 2 ? [1] : [-1]) {
          const lat = side * (s.hw + s.sh + 5);
          const x = s.x + s.rx * lat, z = s.z + s.rz * lat;
          if (!ctx.free(x, z, 2)) continue;
          const g = new THREE.Group();
          const b1 = new THREE.Mesh(ballGeo, snowMat); b1.scale.setScalar(1.5); b1.position.y = 1.3;
          const b2 = new THREE.Mesh(ballGeo, snowMat); b2.scale.setScalar(1.05); b2.position.y = 3.3;
          const head = new THREE.Group(); head.position.y = 4.8;
          const hb = new THREE.Mesh(ballGeo, snowMat); hb.scale.setScalar(0.75);
          const nose = new THREE.Mesh(noseGeo, carrotMat); nose.rotation.x = Math.PI / 2; nose.position.z = 0.9;
          const e1 = new THREE.Mesh(eyeGeo, coalMat); e1.position.set(-0.25, 0.2, 0.66);
          const e2 = new THREE.Mesh(eyeGeo, coalMat); e2.position.set(0.25, 0.2, 0.66);
          const hat = new THREE.Mesh(hatGeo, hatMat); hat.position.y = 0.95;
          const brim = new THREE.Mesh(brimGeo, hatMat); brim.position.y = 0.55;
          head.add(hb, nose, e1, e2, hat, brim);
          const scarf = new THREE.Mesh(scarfGeo, scarfCols[n % 4]); scarf.rotation.x = Math.PI / 2; scarf.position.y = 4.15;
          g.add(b1, b2, head, scarf);
          g.position.set(x, s.y - 0.5, z);
          g.rotation.y = Math.atan2(-s.rx * side, -s.rz * side); // face the road
          g.scale.setScalar(1.3);
          ctx.add(g);
          watchers.push({ g, head, y0: g.position.y, ph: n * 1.3 });
        }
      });
      ctx.onTick((t) => watchers.forEach((w) => {
        const b = Math.abs(Math.sin(t * 3 + w.ph));
        w.g.position.y = w.y0 + b * 0.6;
        w.g.scale.set(1.3 + (1 - b) * 0.08, 1.3 - (1 - b) * 0.1, 1.3 + (1 - b) * 0.08);
        w.head.rotation.y = Math.sin(t * 0.9 + w.ph) * 0.7;
      }));

      // --- penguins: waddling crowds by the road + belly-sliders on a frozen pond
      const blackMat = ctx.toon(0x1a1a2a), bellyMat = ctx.toon(0xffffff), beakMat = ctx.toon(0xffa01a);
      const pBody = new THREE.SphereGeometry(1, 10, 8), pBeak = new THREE.ConeGeometry(0.22, 0.6, 5), pWing = new THREE.BoxGeometry(0.2, 1.1, 0.5);
      function penguin() {
        const g = new THREE.Group();
        const body = new THREE.Mesh(pBody, blackMat); body.scale.set(0.8, 1.15, 0.75); body.position.y = 1.15;
        const belly = new THREE.Mesh(pBody, bellyMat); belly.scale.set(0.6, 0.9, 0.5); belly.position.set(0, 1.05, 0.33);
        const head = new THREE.Mesh(pBody, blackMat); head.scale.setScalar(0.55); head.position.y = 2.45;
        const beak = new THREE.Mesh(pBeak, beakMat); beak.rotation.x = Math.PI / 2; beak.position.set(0, 2.4, 0.6);
        const wl = new THREE.Mesh(pWing, blackMat); wl.position.set(-0.8, 1.3, 0); wl.geometry = pWing;
        const wr = new THREE.Mesh(pWing, blackMat); wr.position.set(0.8, 1.3, 0);
        g.add(body, belly, head, beak, wl, wr);
        g.userData.wings = [wl, wr];
        return g;
      }
      const pens = [];
      const crowdAt = [M.start + 1, M.hp1 + 6, M.leg2, M.exit + 1, M.bump1 + 1, M.last + 6, M.lip, M.box2 + 1];
      crowdAt.forEach((cp, n) => {
        const s = S[near(cp)];
        const side = n % 2 ? -1 : 1;
        for (let k = 0; k < 3; k++) {
          const lat = side * (s.hw + s.sh + 3 + k * 1.8);
          const f = (k - 1) * 2.2;
          const x = s.x + s.rx * lat + s.tx * f, z = s.z + s.rz * lat + s.tz * f;
          if (!ctx.free(x, z, 1)) continue;
          const g = penguin();
          g.position.set(x, s.y - 0.4, z);
          g.rotation.y = Math.atan2(-s.rx * side, -s.rz * side);
          ctx.add(g);
          pens.push({ g, y0: g.position.y, ph: n * 2 + k * 0.7, hop: (n + k) % 3 === 0 });
        }
      });
      ctx.onTick((t) => pens.forEach((p) => {
        const w = Math.sin(t * 6 + p.ph);
        p.g.rotation.z = w * 0.15;
        p.g.userData.wings[0].rotation.z = 0.3 + Math.max(0, w) * 0.9;
        p.g.userData.wings[1].rotation.z = -0.3 - Math.max(0, -w) * 0.9;
        p.g.position.y = p.y0 + (p.hop ? Math.max(0, Math.sin(t * 4 + p.ph)) * 1.2 : 0);
      }));
      // frozen pond inside the last hairpin / start area, with sliding penguins
      const pondX = -40, pondZ = -150;
      const pond = new THREE.Mesh(new THREE.CircleGeometry(38, 28), new THREE.MeshLambertMaterial({ color: 0xaee8ff, emissive: 0x1a3a5a }));
      pond.rotation.x = -Math.PI / 2; pond.position.set(pondX, 0.02, pondZ);
      ctx.add(pond);
      const sliders = [];
      for (let k = 0; k < 5; k++) {
        const g = penguin();
        g.rotation.x = Math.PI / 2 - 0.2; // belly down
        const holder = new THREE.Group(); holder.add(g); ctx.add(holder);
        sliders.push({ holder, r: 10 + k * 5, sp: 0.5 + k * 0.12, ph: k * 1.3 });
      }
      ctx.onTick((t) => sliders.forEach((p) => {
        const a = t * p.sp + p.ph;
        p.holder.position.set(pondX + Math.cos(a) * p.r, 0.7, pondZ + Math.sin(a) * p.r);
        p.holder.rotation.y = -a; // facing along the circle
      }));

      // --- falling snow (one Points mesh)
      const B = track.bounds, FL = 1600;
      const fx = new Float32Array(FL * 3), fsp = new Float32Array(FL);
      for (let i = 0; i < FL; i++) {
        fx[i * 3] = rand(B.x0 - 60, B.x1 + 60); fx[i * 3 + 1] = rand(0, 70); fx[i * 3 + 2] = rand(B.z0 - 60, B.z1 + 60);
        fsp[i] = rand(2, 5);
      }
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.BufferAttribute(fx, 3));
      const flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.7, transparent: true, opacity: 0.9 }));
      flakes.frustumCulled = false;
      ctx.add(flakes);
      ctx.onTick((t, dt) => {
        const d = Math.min(dt || 0.016, 0.1);
        for (let i = 0; i < FL; i++) {
          let y = fx[i * 3 + 1] - fsp[i] * d;
          if (y < 0) y += 70;
          fx[i * 3 + 1] = y;
          fx[i * 3] += Math.sin(t + i) * d * 0.8;
        }
        fg.attributes.position.needsUpdate = true;
      });

      ctx.sign('FROSTY PEAKS', 40, 9, -24, -Math.PI / 2, 20, 4, '#3ab8ff', '#ffffff');
    },
  });
})();

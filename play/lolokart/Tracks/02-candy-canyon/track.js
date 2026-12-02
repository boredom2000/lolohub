// CANDY CANYON - start on a sponge-cake mesa, switchback down into a candy desert canyon, jump the chocolate
// river, then corkscrew back up around the giant lollipop rock and roll home over the wafer bridge.
// See CLAUDE.md in this folder for the design notes.
'use strict';
(function () {
  // arc of control points around (cx, cz): angles a0 -> a1 in n steps, height y0 -> y1 (hairpins)
  const arc = (cx, cz, r, a0, a1, n, y0, y1, opt) => {
    const out = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n, a = a0 + (a1 - a0) * f;
      out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, y0 + (y1 - y0) * f, opt]);
    }
    return out;
  };
  const PI = Math.PI;
  // corkscrew: 1.25 turns climbing around the lollipop rock (centre LX, LZ). The last quarter passes ~21 m
  // above the first quarter (the crossover).
  const LX = -53, LZ = 62, LR = 33;
  const corkscrew = [];
  const STEPS = 10, TURN = 2.5 * Math.PI, Y0 = 5, Y1 = 32;
  for (let k = 0; k <= STEPS; k++) {
    const a = Math.PI / 2 + (k / STEPS) * TURN;
    corkscrew.push([LX + Math.cos(a) * LR, LZ + Math.sin(a) * LR, Y0 + (Y1 - Y0) * (k / STEPS), { bank: 1.6, w: 15 }]);
  }

  LK.registerTrack({
    id: 'candy-canyon',
    order: 2,
    name: 'CANDY CANYON',
    blurb: 'Switchbacks, a choc-river jump and a lollipop corkscrew.',
    difficulty: 2,
    seed: 22,
    theme: {
      sky: [0xff6fc8, 0xffd9ef, 0xffc0dc],
      fog: 0xffd4ec, fogNear: 220, fogFar: 760,
      ground: 0xffc49a, groundY: -1,      // pink-orange sugar sand
      road: '#6b5a8a',
      roadLine: 'rgba(255,240,120,0.9)',
      roadDash: 'rgba(255,255,255,0.55)',
      shoulder: 0xfff0f8,
      kerb: [0xff2f6a, 0xffffff],
      wall: [0x2fd3ff, 0xffffff],
      skirt: 0xd88a3a,          // cake sponge slab
      under: 0x8a4a1a,
      pillar: 0xf2c27a, pillarBottom: -1,   // wafer pillars
      gate: 0xffd21a,
      hemi: [0xffffff, 0xff88cc],
      killY: -12,
    },
    defaults: { width: 16, shoulder: 5, wall: true, bank: 1.2, skirt: 2.4, pillars: true },
    points: [
      // 0-1 start straight on the mesa top
      [0, -123, 24], [45, -123, 24],
      // 2-6 hairpin 1 (right, r 23, banked) starts the drop
      ...arc(88, -98, 25, -PI / 2, PI / 2, 4, 23.5, 18, { bank: 1.8 }),
      // 7 switchback leg west (a wafer bridge over the chocolate river)
      [55, -73, 15],
      // 8-12 hairpin 2 (left, r 22, banked)
      ...arc(20, -50, 23, -PI / 2, -3 * PI / 2, 4, 13, 9, { bank: 1.8 }),
      // 13-14 leg east down to the canyon floor
      [55, -28, 6.5], [85, -37, 4],
      // 15-17 long right-hand sweeper on the canyon floor
      [115, -28, 2.6, { bank: 1.5 }], [131, 0, 1.4, { bank: 1.5 }], [132, 31, 1],
      // 18-20 gumdrop hops (crests), turning left towards the river
      [128, 59, 5], [115, 82, 1.5], [97, 98, 4],
      // 21-24 straight run-up, ramp, lip over the chocolate river, landing
      [82, 108, 2], [70, 111, 2, { ramp: true }],
      [51, 111, 8, { gap: true }],
      [33, 110, 5.5],
      // 25-26 into the corkscrew
      [11, 105, 5], [-18, 95, 5],
      // 27-37 corkscrew up around the lollipop rock
      ...corkscrew,
      // 38-43 down from the rock over the wafer bridge, a crest, back onto the mesa
      [-87, 22, 31.5], [-84, -15, 30.5, { w: 15 }], [-75, -51, 25], [-66, -82, 27.5], [-46, -111, 25], [-23, -123, 24],
    ],
    areas: [
      // the sugar flats on the canyon floor: gumdrops, candy poles and rolling donuts
      { at: 0.361, len: 104, width: 36, surf: 'candy', obstacles: ['gumdrop', 'candy', 'donut', 'gumdrop', 'mud'], count: 8 },
    ],
    forks: [
      // the wafer bridge splits in two over the void
      { at: 0.813, len: 86, lanes: [9, 9], island: 6, fill: 'void', hazards: { lane: 1, type: 'candy', n: 2 } },
    ],
    boosts: [
      { cp: 22, shift: -6, lane: 0, len: 9 },     // at the foot of the jump ramp - you need the speed
      { cp: 15, shift: 6, lane: -0.35, len: 8 },  // out of the switchbacks onto the floor
      { cp: 39, shift: 0, lane: 0, len: 8 },      // wafer bridge
    ],
    // coins on the risky lines: inside of both hairpins, over a gumdrop crest, the jump, inside of the corkscrew
    coins: [
      { cp: 4, shift: -8, lane: 0.6, n: 5, gap: 4 },     // hairpin 1 inside (right turn)
      { cp: 10, shift: -8, lane: -0.6, n: 5, gap: 4 },   // hairpin 2 inside (left turn)
      { cp: 18, shift: -4, lane: 0.5, n: 6, gap: 3 },    // over the first gumdrop crest
      { cp: 22, shift: 4, lane: 0, n: 6, gap: 3 },       // up the ramp, straight line for the jump
      { cp: 32, shift: 0, lane: 0.65, n: 8, gap: 4 },    // inside of the corkscrew (right-hander)
      { cp: 41, shift: -6, lane: -0.5, n: 5, gap: 3 },   // over the crest before home
    ],
    itemBoxes: [
      { cp: 1, shift: 10 },    // after the start
      { cp: 17, shift: 0 },    // mid-lap, canyon floor before the hops
      { cp: 38, shift: 12 },   // top of the rock, before the last section
    ],
    scenery(ctx) {
      const { THREE, rand, track } = ctx;
      const S = track.s, RX = 42;   // RX: the chocolate river runs along z at this x, under the jump

      // ---- the sponge-cake mesa under the start (layered: sponge, cream, jam)
      {
        const layers = [[0xd88a3a, 0, 9], [0xfff4e0, 9, 11], [0xff4a7a, 11, 13], [0xd88a3a, 13, 22]];
        for (const [c, y0, y1] of layers) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(112, y1 - y0, 30), ctx.toon(c));
          b.position.set(28, -1 + (y0 + y1) / 2, -123);
          ctx.add(b);
        }
        // icing drips around the top edge
        const drips = [];
        for (let x = -26; x <= 82; x += 6) for (const zs of [-1, 1]) drips.push({ x: x + rand(-1, 1), y: 19.5, z: -123 + zs * 15.2, sv: [1.4, rand(2, 4.5), 1.4], color: 0xfff4e0 });
        ctx.instanced(new THREE.SphereGeometry(1, 8, 6), ctx.toon(0xffffff), drips);
      }

      // ---- chocolate river under the jump, with marshmallows floating down it
      const river = new THREE.Mesh(new THREE.PlaneGeometry(30, 400), ctx.lambert(0x5a2a10, 0x2a1000));
      river.rotation.x = -Math.PI / 2;
      river.position.set(RX, -0.85, 100);
      ctx.add(river);
      const mallowGeo = new THREE.CylinderGeometry(1.6, 1.6, 2.2, 12);
      const mallows = ctx.instanced(mallowGeo, ctx.toon(0xffffff), Array.from({ length: 12 }, (_, i) => ({ x: RX, y: -0.3, z: 0, color: i % 3 ? 0xffffff : 0xffb8e0 })));
      {
        const o = new THREE.Object3D();
        ctx.onTick((t) => {
          for (let i = 0; i < 12; i++) {
            const z = -98 + ((t * 6 + i * 33) % 396);
            o.position.set(RX + Math.sin(i * 2.1) * 9, -0.2 + Math.sin(t * 2 + i) * 0.25, z);
            o.rotation.set(Math.PI / 2, 0, t * 0.6 + i);
            o.updateMatrix();
            mallows.setMatrixAt(i, o.matrix);
          }
          mallows.instanceMatrix.needsUpdate = true;
        });
      }
      ctx.sign('JUMP!', 75, 10, 127, Math.PI / 2, 14, 4, '#ffd21a', '#ff2f6a');

      // ---- the giant lollipop rock in the middle of the corkscrew (stick + spinning swirl)
      {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 52, 12), ctx.toon(0xffffff));
        stick.position.set(LX, 25, LZ);
        ctx.add(stick);
        for (let k = 0; k < 5; k++) {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.4, 3, 12), ctx.toon(0xff2f6a));
          band.position.set(LX, 4 + k * 10, LZ);
          ctx.add(band);
        }
        const pop = new THREE.Group();
        pop.position.set(LX, 64, LZ);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 5, 28), ctx.toon(0xff6fd2));
        disc.rotation.x = Math.PI / 2;
        pop.add(disc);
        const swirlC = [0xffffff, 0x2fd3ff, 0xffd21a];
        for (let k = 0; k < 3; k++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(4 + k * 4, 1.1, 6, 24), ctx.toon(swirlC[k]));
          ring.position.z = 2.6;
          pop.add(ring);
          const ring2 = ring.clone(); ring2.position.z = -2.6; pop.add(ring2);
        }
        ctx.add(pop);
        ctx.onTick((t) => { pop.rotation.y = t * 0.5; pop.rotation.z = Math.sin(t * 0.8) * 0.15; });
        ctx.sign('CORKSCREW!', 0, 12, 120, Math.PI / 2, 16, 4, '#9b5cff', '#ffe81a');
      }

      // ---- canyon walls: big layered candy buttes in a ring, a few right by the switchbacks
      const butteC = [[0xff8fc8, 0xfff4e0], [0xb48aff, 0xffe0f4], [0x7fe0ff, 0xffffff], [0xffb05a, 0xff4a7a]];
      const buttes = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + rand(-0.1, 0.1), d = rand(260, 340);
        buttes.push([25 + Math.cos(a) * d, Math.sin(a) * d, rand(35, 60), rand(45, 90), i % 4]);
      }
      for (const p of [[150, -110, 18, 30, 2], [178, 50, 18, 26, 3], [-125, 100, 20, 40, 0], [-150, -60, 16, 34, 1], [10, 175, 18, 22, 1]]) buttes.push(p);
      const cylGeo = new THREE.CylinderGeometry(0.85, 1, 1, 9);
      const bItems = [];
      for (const [x, z, r, h, c] of buttes) {
        if (!ctx.free(x, z, r + 2)) continue;
        const n = 4;
        for (let k = 0; k < n; k++) {
          const hh = h / n;
          bItems.push({ x, y: -1 + hh * (k + 0.5), z, sv: [r * (1 - k * 0.04), hh, r * (1 - k * 0.04)], color: butteC[c][k % 2] });
        }
      }
      ctx.instanced(cylGeo, ctx.toon(0xffffff), bItems);

      // ---- lollipop trees on the sand
      const trees = [];
      ctx.scatter(150, 20, 330, 6, (x, z) => Math.abs(x - RX) > 18 && trees.push({ x, z, s: rand(0.9, 1.7), y: -1 }));
      ctx.trees(trees, 'lolly', { trunk: 0xffffff, crown: [0xff3b6a, 0x2fd3ff, 0xffd21a, 0x9b5cff, 0x5fe36a] });

      // ---- candy canes along the low road (instanced: pole, red bands, hook)
      {
        const poles = [], bands = [], hooks = [];
        ctx.along(26, 3, (x, z, s, side) => {
          if (s.y > 3) return;
          const ry = s.yaw + (side > 0 ? Math.PI : 0);
          poles.push({ x, y: 3.5, z });
          for (let k = 0; k < 3; k++) bands.push({ x, y: 0.5 + k * 2.6, z });
          hooks.push({ x: x + Math.cos(ry) * 1.6, y: 8, z: z - Math.sin(ry) * 1.6, ry });
        });
        ctx.instanced(new THREE.CylinderGeometry(0.5, 0.5, 9, 8), ctx.toon(0xffffff), poles);
        ctx.instanced(new THREE.CylinderGeometry(0.54, 0.54, 1, 8), ctx.toon(0xff2f4a), bands);
        ctx.instanced(new THREE.TorusGeometry(1.6, 0.5, 6, 12, Math.PI), ctx.toon(0xff2f4a), hooks);
      }

      // ---- bouncing gumdrops on the canyon floor (one instanced mesh, animated)
      {
        const gd = [];
        ctx.scatter(40, 30, 260, 8, (x, z) => Math.abs(x - RX) > 18 && gd.push({ x, z, s: rand(1.6, 3), color: [0xff3b6a, 0x5fe36a, 0xffd21a, 0x9b5cff, 0x2fd3ff][gd.length % 5], ph: rand(0, 6) }));
        const geo = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        const m = ctx.instanced(geo, ctx.toon(0xffffff), gd.map((g) => ({ x: g.x, y: -1, z: g.z, s: g.s, color: g.color })));
        const o = new THREE.Object3D();
        if (m) ctx.onTick((t) => {
          gd.forEach((g, i) => {
            const b = Math.abs(Math.sin(t * 2.2 + g.ph));
            o.position.set(g.x, -1 + b * g.s * 1.4, g.z);
            const sq = 1 - (1 - b) * 0.3;
            o.scale.set(g.s / Math.sqrt(sq), g.s * sq, g.s / Math.sqrt(sq));
            o.rotation.set(0, 0, 0);
            o.updateMatrix();
            m.setMatrixAt(i, o.matrix);
          });
          m.instanceMatrix.needsUpdate = true;
        });
      }

      // ---- giant donuts rolling slowly on their edge far out, gumdrop mountains, cotton candy clouds
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3, d = 240;
        const x = 25 + Math.cos(a) * d, z = Math.sin(a) * d;
        if (!ctx.free(x, z, 14)) continue;
        const dn = new THREE.Mesh(new THREE.TorusGeometry(7, 3.2, 10, 22), ctx.toon([0xff6fd2, 0x8a4a1a, 0xfff0a0][i % 3]));
        dn.position.set(x, 9, z);
        dn.rotation.y = a;
        ctx.add(dn);
        ctx.onTick((t) => { dn.rotation.z = t * 0.7 + i; });
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.2;
        const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), ctx.toon([0x9b5cff, 0x2fd3ff, 0xff6fd2, 0x5fe36a][i % 4]));
        m.position.set(25 + Math.cos(a) * 560, -1, Math.sin(a) * 560);
        m.scale.set(rand(80, 120), rand(70, 130), rand(80, 120));
        ctx.add(m);
      }
      for (let i = 0; i < 12; i++) {
        const c = ctx.cloud(rand(-420, 460), rand(70, 120), rand(-420, 420), rand(4, 8), [0xffffff, 0xffc8f0, 0xc8f0ff][i % 3]);
        const x0 = c.position.x;
        ctx.onTick((t) => { c.position.x = x0 + Math.sin(t * 0.05 + i) * 40; });
      }
      void S;
    },
  });
})();

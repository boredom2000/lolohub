// VOLCANO VAULT - lava-field chicanes, a spiral climb 1.25 times around the volcano to the crater rim
// (the top lap passes 21 m over the first one, and the whole spiral passes over the approach road),
// a jump over the lava river, then a fast S-bend descent through the glowing lava tube and a banked sweeper home.
'use strict';
(function () {
  // ---- the spiral: clockwise around the cone, radius R, from the west point (heading north) up 1.25 turns
  const CX = 0, CZ = 0, R = 70, Y0 = 5, Y1 = 31, STEPS = 15; // 15 x 30 deg = 450 deg
  const spiral = [];
  for (let k = 0; k <= STEPS; k++) {
    const a = Math.PI - (k * Math.PI) / 6; // clockwise seen from above (+x right, +z up the map)
    spiral.push([CX + Math.cos(a) * R, CZ + Math.sin(a) * R, Y0 + ((Y1 - Y0) * k) / STEPS, { bank: 1.6 }]);
  }

  const points = [
    // 0: start / finish, heading west along the southern lava flats
    [54, -132, 3],
    [24, -132, 3],
    [-6, -130, 3],
    // lava-field chicane
    [-36, -126, 3.5],
    [-66, -128, 4],
    [-92, -123, 4],
    // sweeping right turn north, then a little S onto the spiral (under the spiral's high SW quarter)
    [-113, -98, 4, { bank: 1.5 }],
    [-106, -64, 4],
    [-88, -50, 4],
    [-74, -26, 4.5],
    // 10..25: the spiral climb
    ...spiral,
    // 26: crater rim, curving north-east away from the cone
    [28, R + 7, 32],
    [50, R + 16, 32, { ramp: true }],          // ramp up to the lip
    [66, R + 22, 35, { gap: true, wall: false }], // 28: flying over the lava river
    [82, R + 28, 31.5],                        // landing, sloping on down
    // 30: the lava tube: fast descent with S-bends down the east side
    [112, R + 27, 27, { w: 15, bank: 1.5 }],
    [136, R + 2, 24, { w: 15, bank: 1.5 }],
    [135, 38, 21, { w: 15 }],
    [122, 18, 18, { w: 15 }],
    [123, -8, 15, { w: 15 }],
    [135, -32, 12, { w: 15 }],
    [144, -60, 9, { w: 15 }],
    // 37: big banked sweeper home
    [134, -96, 6, { bank: 1.7 }],
    [108, -122, 4, { bank: 1.7 }],
    [84, -132, 3],
  ];
  const SP = 10, RIM = 26, RAMP = 27, LAND = 29, TUBE = 30, HAIR = 37;

  LK.registerTrack({
    id: 'volcano-vault',
    order: 4,
    name: 'VOLCANO VAULT',
    blurb: 'Spiral up the volcano, jump the lava, slide down the tube!',
    difficulty: 3,
    seed: 44,
    theme: {
      sky: [0x1a0010, 0xff5a1a, 0x3a0a00],
      fog: 0x5a1408, fogNear: 160, fogFar: 640,
      ground: 0xff4a00, groundEmissive: 0xcc2200, groundY: 0,
      road: '#2a2228',
      roadLine: 'rgba(255,140,0,0.95)',
      roadDash: 'rgba(255,220,120,0.6)',
      shoulder: 0x3a2a26,
      kerb: [0xff7a1a, 0x111111],
      wall: [0x111111, 0xff7a1a],
      wallHeight: 1.2,
      skirt: 0x2a1a18, under: 0x1a1010,
      pillar: 0x2a1a18, pillarBottom: 0,
      gate: 0xff7a1a, gateBanner: '#220000',
      hemi: [0xffaa66, 0xff3300], hemiIntensity: 0.8, sun: 0xffc080, sunIntensity: 0.7,
      killY: -6,
    },
    defaults: { width: 16, shoulder: 3, wall: true, bank: 1.3, skirt: 3.6, pillars: true },
    points,
    areas: [
      // the lava flats: a wide field of hot rocks
      { at: 0.025, len: 92, width: 34, surf: 'rock', obstacles: ['lavarock', 'lavarock', 'barrel'], count: 6 },
    ],
    forks: [
      // halfway up the spiral: two ledges with lava between them
      { at: 0.447, len: 100, lanes: [8, 8], island: 5, fill: 'lava', hazards: { lane: 0, type: 'lavarock', n: 2 } },
    ],
    boosts: [
      { cp: RAMP, shift: -6, lane: 0, len: 9 },     // run-up to the jump
      { cp: 4, shift: 0, lane: 0.5, len: 8 },        // chicane exit, outside line
      { cp: SP + 2, shift: 0, lane: 0.4, len: 8 },   // spiral foot, outside lane
      { cp: SP + 8, shift: 0, lane: -0.5, len: 8 },  // mid-spiral, inside lane
      { cp: TUBE + 3, shift: 0, lane: 0, len: 8 },   // lava tube
    ],
    // coins on the risky lines: chicane apexes, the spiral's inside lane, the jump, the tube's S, hairpin apex
    coins: [
      { cp: 3, shift: 0, lane: 0.6, n: 5, gap: 3 },
      { cp: 5, shift: 0, lane: -0.6, n: 5, gap: 3 },
      { cp: SP + 3, shift: 0, lane: -0.7, n: 6, gap: 4 },
      { cp: SP + 12, shift: 0, lane: -0.7, n: 6, gap: 4 },
      { cp: LAND, shift: 4, lane: 0, n: 5, gap: 3 },
      { cp: TUBE + 3, shift: 10, lane: 0.6, n: 5, gap: 3 },
      { cp: TUBE + 5, shift: 0, lane: -0.6, n: 5, gap: 3 },
      { cp: HAIR + 1, shift: 0, lane: 0.6, n: 5, gap: 3 },
    ],
    itemBoxes: [
      { cp: 2, shift: 0 },          // after the start
      { cp: SP + 7, shift: 0 },     // halfway up the spiral
      { cp: TUBE + 1, shift: 0 },   // after landing the jump
      { cp: HAIR - 1, shift: 0 },   // before the hairpin home
    ],
    scenery(ctx) {
      const { THREE, rand, track } = ctx;
      const glowMat = (c) => new THREE.MeshBasicMaterial({ color: c });
      // sign beside the road at control point cp (+shift m), lat metres to the side, facing oncoming karts
      const signAt = (cp, shift, lat, text, w, bg) => {
        const c = points[cp];
        const s = track.at(track.nearestSample(new THREE.Vector3(c[0], c[2], c[1])) + Math.round(shift / track.spacing));
        ctx.sign(text, s.x + s.rx * lat, s.y + 5, s.z + s.rz * lat, Math.atan2(-s.tx, -s.tz), w, w / 3.6, bg, '#220000');
      };
      // ---- the volcano inside the spiral
      const TOP_R = 18, BASE_R = R - 20, CONE_H = 40;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(TOP_R, BASE_R, CONE_H, 14, 1, true), ctx.lambert(0x3a2420));
      cone.position.set(CX, CONE_H / 2, CZ);
      ctx.add(cone);
      // glowing lava streaks lying on the cone, pulsing
      const slant = Math.hypot(BASE_R - TOP_R, CONE_H);
      const streakGeo = new THREE.BoxGeometry(2.6, slant, 0.8);
      const streakMat = glowMat(0xff8a00);
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        const m = new THREE.Mesh(streakGeo, streakMat);
        const rm = (TOP_R + BASE_R) / 2 + 0.3;
        m.position.set(CX + Math.cos(a) * rm, CONE_H / 2, CZ + Math.sin(a) * rm);
        const dir = new THREE.Vector3(-Math.cos(a) * (BASE_R - TOP_R), CONE_H, -Math.sin(a) * (BASE_R - TOP_R)).normalize();
        m.quaternion.setFromUnitVectors(up, dir);
        ctx.add(m);
      }
      ctx.onTick((t) => streakMat.color.setHSL(0.07 + 0.025 * Math.sin(t * 2.2), 1, 0.5 + 0.08 * Math.sin(t * 3.1)));
      const crater = new THREE.Mesh(new THREE.CircleGeometry(TOP_R, 16), glowMat(0xffb000));
      crater.rotation.x = -Math.PI / 2;
      crater.position.set(CX, CONE_H - 1, CZ);
      ctx.add(crater);
      // eruption: smoke puffs + lava blobs flying out of the crater
      const puffs = [];
      for (let i = 0; i < 10; i++) {
        const p = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), ctx.toon(0x4a4a4a));
        ctx.add(p); puffs.push(p);
      }
      const blobs = [];
      for (let i = 0; i < 8; i++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), glowMat(0xffd040));
        ctx.add(b); blobs.push({ b, a: (i / 8) * Math.PI * 2, ph: i * 0.37 });
      }
      ctx.onTick((t) => {
        puffs.forEach((p, i) => {
          const f = (t * 0.18 + i / puffs.length) % 1;
          p.position.set(CX + Math.sin(i * 3 + t * 0.2) * 8 * f, CONE_H + 2 + f * 70, CZ + Math.cos(i * 2) * 8 * f);
          p.scale.setScalar(0.6 + f * 3);
        });
        blobs.forEach((o) => {
          const f = (t * 0.45 + o.ph) % 1.6; // 0..1 flying, then hidden in the crater
          const d = f < 1 ? f * 30 : 0, h = f < 1 ? 39 + Math.sin(f * Math.PI) * 26 - f * 8 : 30;
          o.b.position.set(CX + Math.cos(o.a) * d * 0.5, h, CZ + Math.sin(o.a) * d * 0.5);
        });
        crater.material.color.setHSL(0.09 + Math.sin(t * 3) * 0.02, 1, 0.55);
      });
      signAt(RIM, -10, -13, 'CRATER RIM', 14, '#ff7a1a');

      // ---- the lava river under the jump (a bright strip across the jump with rolling waves)
      const lip = points[RAMP + 1], rp = points[RAMP], ld = points[LAND];
      let px = -(ld[1] - rp[1]), pz = ld[0] - rp[0];
      const pl = Math.hypot(px, pz); px /= pl; pz /= pl; // across the jump
      const RL = 110, rcx = lip[0], rcz = lip[1];
      const river = new THREE.Mesh(new THREE.PlaneGeometry(RL, 20), glowMat(0xffa000));
      river.rotation.x = -Math.PI / 2;
      river.rotation.z = Math.atan2(-pz, px); // plane's length lies along (px, pz)
      river.position.set(rcx, 0.15, rcz);
      ctx.add(river);
      const waves = [];
      for (let i = 0; i < 12; i++) {
        const w = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), glowMat(0xffe070));
        ctx.add(w); waves.push(w);
      }
      ctx.onTick((t) => {
        waves.forEach((w, i) => {
          const u = (((t * 0.1 + i / waves.length) % 1) - 0.5) * (RL - 8);
          const bob = Math.abs(Math.sin(t * 2 + i));
          w.position.set(rcx + px * u + pz * ((i % 3) - 1) * 5, 0.2 + bob * 1.2, rcz + pz * u - px * ((i % 3) - 1) * 5);
          w.scale.set(1.6, 0.5 + bob * 0.5, 1.6);
        });
        river.material.color.setHSL(0.1 + 0.02 * Math.sin(t * 2.5), 1, 0.52);
      });
      signAt(RAMP, -12, 13, 'JUMP!', 10, '#ffe81a');

      // ---- the lava tube: glowing rock arches over the descent, pulsing
      const archGeo = new THREE.TorusGeometry(12.4, 1.3, 6, 14, Math.PI);
      const archItems = [];
      const i0 = track.nearestSample(new THREE.Vector3(points[TUBE][0], points[TUBE][2], points[TUBE][1]));
      const i1 = track.nearestSample(new THREE.Vector3(points[HAIR - 1][0], points[HAIR - 1][2], points[HAIR - 1][1]));
      const step = Math.round(13 / track.spacing);
      for (let i = i0; i < i1; i += step) {
        const s = track.s[i];
        // rz rolls the arch with the road's bank (else the raised outer edge hits the ring)
        archItems.push({ x: s.x, y: s.y - 0.5, z: s.z, ry: s.yaw, rz: -Math.atan(s.sb), sv: [1.15, 1.1, 1], color: archItems.length % 2 ? 0x2a1a18 : 0x3a2420 });
      }
      ctx.instanced(archGeo, ctx.lambert(0xffffff), archItems);
      const ringMat = glowMat(0xff6a00);
      const rings = ctx.instanced(new THREE.TorusGeometry(11.3, 0.4, 4, 14, Math.PI), ringMat, archItems.map((a) => Object.assign({}, a, { color: null })));
      ctx.onTick((t) => { ringMat.color.setHSL(0.06 + 0.03 * Math.sin(t * 4), 1, 0.5 + 0.1 * Math.sin(t * 6)); });
      void rings;
      signAt(LAND, 0, 14, 'LAVA TUBE', 12, '#ff7a1a');

      // ---- bubbling lava everywhere off the road
      const bubbles = [];
      const bubMat = glowMat(0xffd040);
      for (let i = 0; i < 40; i++) {
        let x, z, n = 0;
        do { x = rand(-200, 220); z = rand(-200, 170); } while (!ctx.free(x, z, 4) && n++ < 30);
        if (Math.hypot(x - CX, z - CZ) < BASE_R + 2) continue;
        const b = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), bubMat);
        b.position.set(x, -2, z);
        ctx.add(b); bubbles.push({ b, ph: rand(0, 3) });
      }
      ctx.onTick((t) => bubbles.forEach(({ b, ph }) => {
        const f = (t * 0.6 + ph) % 3;
        b.position.y = f < 1 ? -0.6 + Math.sin(f * Math.PI) * 1.4 : -3;
        b.scale.setScalar(f < 1 ? 0.6 + f : 1);
      }));
      // dark rock islands and spiky rocks (instanced cones), distant jagged peaks
      const rocks = [];
      ctx.scatter(70, 30, 260, 6, (x, z) => {
        if (Math.hypot(x - CX, z - CZ) < BASE_R + 3) return;
        const s = rand(1, 3.5);
        const sy = s * rand(1.5, 3);
        rocks.push({ x, y: sy * 2.5 - 0.5, z, sv: [s, sy, s], ry: rand(0, 6), color: [0x2a1a18, 0x3a2420, 0x1a1010][rocks.length % 3] });
      });
      const rockGeo = new THREE.ConeGeometry(2, 5, 5);
      ctx.instanced(rockGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), rocks);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + rand(-0.1, 0.1), d = rand(300, 520);
        ctx.mountain(Math.cos(a) * d, Math.sin(a) * d, rand(25, 60), rand(40, 150), [0x2a1a18, 0x3a2420, 0x1a1010][i % 3], 0);
      }
      // two small smoking cones far out
      for (const [x, z] of [[-200, 120], [230, -200]]) {
        ctx.mountain(x, z, 40, 70, 0x3a2420, 0);
        const puff = [];
        for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(5, 1), ctx.toon(0x555555)); ctx.add(p); puff.push(p); }
        ctx.onTick((t) => puff.forEach((p, i) => {
          const f = (t * 0.12 + i / puff.length) % 1;
          p.position.set(x + f * 12, 70 + f * 60, z);
          p.scale.setScalar(0.5 + f * 2.5);
        }));
      }
      signAt(1, 0, -14, 'HOT!', 10, '#ff7a1a');
    },
  });
})();

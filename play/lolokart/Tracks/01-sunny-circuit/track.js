// SUNNY CIRCUIT - rolling green countryside figure-8: under the bridge, over the hills, round the windmill,
// through the sheep field, over the duck pond and back over the bridge. See CLAUDE.md in this folder.
'use strict';
LK.registerTrack({
  id: 'sunny-circuit',
  order: 1,
  name: 'SUNNY CIRCUIT',
  blurb: 'Hills, a windmill and a big bridge. Learn the ropes!',
  difficulty: 1,
  seed: 11,
  theme: {
    sky: [0x3aa0ff, 0xbfe8ff, 0x9ad48a],
    fog: 0xcfeeff, fogNear: 240, fogFar: 820,
    ground: 0x5fc94a,
    road: '#4a4a58',
    shoulder: 0x7ad85a,
    kerb: [0xff3b3b, 0xffffff],
    wall: [0xff3b3b, 0xffffff],
    skirt: 0x8a6a4a, under: 0x6b4a2a,
    pillar: 0xd8d0c0, pillarBottom: 0,
    gate: 0xff2fd6,
    hemi: [0xffffff, 0x447733],
    killY: -20,
  },
  defaults: { width: 18, shoulder: 6, wall: true, bank: 0.8, skirt: 2.2, pillars: true },
  // [x, z, height, {options}] - a closed loop, driven in this order. First point = start line.
  points: [
    // 0-3 start straight NE, under the bridge
    [-95, -75, 0.8], [-62, -47, 0.8], [-30, -20, 0.8], [0, 0, 0.8],
    // 4-11 east lobe (right turns): a kicker crest, rolling hill, climb to the windmill hill
    [30, 26, 1.1], [58, 52, 2], [77, 64, 2.5, { ramp: true }], [92, 70, 5], [122, 72, 3],
    [150, 62, 9], [180, 48, 15], [208, 46, 21],
    // 12-15 windmill hairpin on the hilltop
    [228, 26, 26], [234, -2, 28, { bank: 1.6 }], [218, -28, 28, { bank: 1.6 }], [192, -36, 26.5],
    // 16-21 drop off the hill (float), left-right wiggle, banked right turn up to the bridge
    [166, -32, 25.5, { bank: 0.4 }], [138, -16, 21.5, { bank: 0.4 }], [106, -30, 18, { bank: 0.3 }], [98, -56, 16, { bank: 1.1 }], [66, -80, 15, { bank: 1.2 }], [36, -64, 14],
    // 22-24 the bridge (over the start straight)
    [12, -15, 13.5], [-12, 12, 13.5], [-38, 40, 12.5],
    // 25-30 west lobe (left turns): down into the valley and the duck-pond jump
    [-60, 66, 10], [-84, 88, 6.5], [-110, 98, 3.5, { ramp: true }], [-136, 101, 7.5, { gap: true }], [-148, 101, 2.6], [-172, 97, 2.8],
    // 31-35 sheep-field S-bend
    [-196, 80, 2.8], [-198, 54, 2.8], [-188, 30, 3], [-196, 4, 3], [-206, -26, 2],
    // 36-39 last left sweeper back onto the start straight
    [-206, -62, 2.8], [-188, -98, 4.5, { bank: 1.3 }], [-158, -118, 4.5, { bank: 1.3 }], [-127, -102, 2.4],
  ],
  forks: [
    // the climb to the hill splits: stay low, or take the high path over the rise (more coins)
    { at: 0.185, len: 84, lanes: [10, 10], island: 7, lift: [0, 4], fill: 'grass', hazards: { lane: 0, type: 'hay', n: 2 } },
  ],
  areas: [
    // the sheep meadow: wide open grass, wandering sheep and hay bales
    { at: 0.835, len: 90, width: 36, surf: 'grass', obstacles: ['hay', 'sheep', 'tree'], count: 5 },
  ],
  boosts: [
    { cp: 27, shift: -6, lane: 0, len: 9 },     // at the foot of the duck-pond ramp
    { cp: 1, shift: 10, lane: -0.4, len: 8 },
    { cp: 17, shift: 0, lane: 0.4, len: 8 },     // down the windmill hill
    { cp: 37, shift: 0, lane: 0.4, len: 8 },     // into the last sweeper
  ],
  coins: [
    { cp: 3, shift: -6, lane: 0.5, n: 6, gap: 4 },      // under the bridge
    { cp: 6, shift: 2, lane: 0, n: 5, gap: 4 },         // up the kicker and through the air
    { cp: 9, shift: 0, lane: 0.5, n: 5, gap: 4 },       // up the hill, inside line
    { cp: 13, shift: -8, lane: 0.6, n: 7, gap: 4 },     // tight inside line of the windmill hairpin
    { cp: 16, shift: 6, lane: 0, n: 5, gap: 4 },        // the floaty drop off the hill
    { cp: 22, shift: 0, lane: -0.5, n: 7, gap: 4 },     // along the bridge
    { cp: 29, shift: 6, lane: 0, n: 5, gap: 4 },        // jump landing
    { cp: 33, shift: -6, lane: -0.3, n: 6, gap: 4 },    // through the S-bend apex
    { cp: 38, shift: 0, lane: 0.55, n: 6, gap: 4 },     // inside of the last sweeper
  ],
  itemBoxes: [
    { cp: 4, shift: 0 },     // after the start
    { cp: 18, shift: 0 },    // mid-lap, after the windmill drop
    { cp: 31, shift: 0 },    // before the last section (sheep field)
  ],
  scenery(ctx) {
    const { THREE, rand, track } = ctx;
    const S = track.s, N = track.N;
    const POND = [-142, 101]; // under the jump gap (points 28-29)
    const isNearLower = (s, r) => {
      // true when another, lower part of the road runs close to this sample (the crossing)
      for (let j = 0; j < N; j += 2) {
        const o = S[j];
        if (Math.abs(j - s.i) > 30 && Math.abs(j - s.i) < N - 30 && o.y < s.y - 4 && (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < (r + o.hw + o.sh + 4) ** 2) return true;
      }
      return false;
    };

    // grassy hill mounds under the raised road (not at the bridge, which stands on pillars)
    const mounds = [];
    for (let i = 0; i < N; i += 4) {
      const s = S[i];
      const r = s.hw + s.sh + 10 + s.y * 0.8;
      if (s.y < 2.5 || s.gap || isNearLower(s, r) || Math.hypot(s.x - POND[0], s.z - POND[1]) < 34) continue;
      // top stays under the low (inner) edge of a banked road
      mounds.push({ x: s.x, y: 0, z: s.z, sv: [r, Math.max(0.5, s.y - 3 - Math.abs(s.sb) * s.hw), r], ry: s.yaw });
    }
    const moundGeo = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    ctx.instanced(moundGeo, ctx.lambert(0x58c044), mounds);

    // trees around the outside and in the infields
    const trees = [];
    ctx.scatter(230, 20, 430, 8, (x, z) => { if (ctx.free(x, z, 30)) trees.push({ x, z, s: rand(0.8, 1.5) }); });
    ctx.trees(trees.filter((t, i) => i % 2), 'round');
    ctx.trees(trees.filter((t, i) => !(i % 2)), 'pine', { crown: [0x1f8a3a, 0x2fa84a] });

    // flowers (instanced), wooden fence posts along the low road
    const flowers = [];
    ctx.scatter(300, 15, 300, 3, (x, z) => flowers.push({ x, y: 0.5, z, s: rand(0.7, 1.3), color: [0xff3b3b, 0xffe81a, 0xffffff, 0xff6fd2, 0x9b5cff][Math.floor(rand(0, 5))] }));
    ctx.instanced(new THREE.IcosahedronGeometry(0.6, 0), ctx.toon(0xffffff), flowers);
    const posts = [];
    ctx.along(8, 2, (x, z, s) => { if (s.y < 1) posts.push({ x, y: 0.8, z, ry: s.yaw, color: 0x9a6a3a }); });
    ctx.instanced(new THREE.BoxGeometry(0.4, 1.6, 0.4), ctx.toon(0xffffff), posts);

    // the windmill on the hilltop, inside the hairpin (sails spin)
    {
      const a = S[track.nearestSample(new THREE.Vector3(234, 28, -2))];
      const wx = 210, wz = 0, wy = a.y - 6; // foot sunk into the hill mound
      const mill = new THREE.Group();
      mill.position.set(wx, wy, wz);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5, 22, 10), ctx.toon(0xfff4e0));
      tower.position.y = 11;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 5, 10), ctx.toon(0xff3b3b));
      roof.position.y = 24.5;
      const door = new THREE.Mesh(new THREE.BoxGeometry(2, 3.4, 0.6), ctx.toon(0x8a5a2a));
      door.position.set(0, 7.7, 4.4);
      const hub = new THREE.Group();
      hub.position.set(0, 20, 4.6);
      const sailMat = ctx.toon(0xffffff), armMat = ctx.toon(0x8a5a2a);
      for (let k = 0; k < 4; k++) {
        const arm = new THREE.Group();
        arm.rotation.z = (k * Math.PI) / 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 13, 0.4), armMat);
        bar.position.y = 6.5;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(3, 9, 0.2), sailMat);
        sail.position.set(1.8, 8, 0);
        arm.add(bar, sail);
        hub.add(arm);
      }
      mill.add(tower, roof, door, hub);
      mill.rotation.y = Math.atan2(234 - wx, -2 - wz); // sails face the road
      ctx.add(mill);
      ctx.onTick((t) => { hub.rotation.z = -t * 1.4; });
      ctx.sign('WINDMILL HILL', 256, 34, -2, Math.PI / 2 + 0.2, 16, 4, '#2a7dff', '#ffe81a');
    }

    // bouncing sheep in the S-bend field
    {
      const body = new THREE.SphereGeometry(1.3, 10, 8), head = new THREE.SphereGeometry(0.55, 8, 6);
      const wool = ctx.toon(0xffffff), face = ctx.toon(0x222222);
      let n = 0;
      for (let tries = 0; tries < 200 && n < 18; tries++) {
        const x = rand(-260, -120), z = rand(20, 160);
        if (!ctx.free(x, z, 4)) continue;
        const sh = new THREE.Group();
        const b = new THREE.Mesh(body, wool); b.scale.set(1.3, 1, 1);
        const h = new THREE.Mesh(head, face); h.position.set(1.6, 0.5, 0);
        sh.add(b, h);
        sh.rotation.y = rand(0, 6);
        sh.position.set(x, 1.3, z);
        ctx.add(sh);
        const ph = rand(0, 6), sp = rand(4, 7), ry = sh.rotation.y;
        ctx.onTick((t) => {
          const j = Math.abs(Math.sin(t * sp + ph));
          sh.position.y = 1.3 + j * 0.9;
          sh.rotation.y = ry + Math.sin(t * 0.5 + ph) * 0.6;
        });
        n++;
      }
      ctx.sign('SHEEP CROSSING', -228, 8, 40, Math.PI / 2, 16, 4, '#7dff2f', '#1a3300');
    }

    // duck pond under the jump, with bobbing ducks
    {
      const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 24), ctx.lambert(0x2fa8ff, 0x0a3060));
      pond.rotation.x = -Math.PI / 2;
      pond.scale.set(22, 30, 1);
      pond.position.set(POND[0], 0.05, POND[1]);
      ctx.add(pond);
      const duckBody = new THREE.SphereGeometry(0.9, 8, 6), duckHead = new THREE.SphereGeometry(0.5, 8, 6);
      const yellow = ctx.toon(0xffe81a);
      for (let k = 0; k < 5; k++) {
        const d = new THREE.Group();
        const b = new THREE.Mesh(duckBody, yellow); b.scale.set(1.3, 0.8, 1);
        const h = new THREE.Mesh(duckHead, yellow); h.position.set(0.9, 0.8, 0);
        d.add(b, h);
        ctx.add(d);
        const ph = k * 1.3, cz = POND[1] + (k % 2 ? 18 : -18), r = 3 + k * 0.8;
        ctx.onTick((t) => {
          const a = t * 0.3 + ph;
          d.position.set(POND[0] + Math.sin(a) * r * 0.6, 0.4 + Math.sin(t * 3 + ph) * 0.12, cz + Math.cos(a) * r);
          d.rotation.y = a + Math.PI / 2;
        });
      }
      ctx.sign('DUCK JUMP!', -128, 15, 116, -Math.PI / 2, 12, 4, '#ffe81a', '#ff3b3b');
    }

    // red barn by the start straight + a grandstand with bouncing fans
    {
      const barn = new THREE.Group();
      const walls = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 12), ctx.toon(0xd8342a));
      walls.position.y = 4.5;
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.6, 12.4, 4, 1, false, 0, Math.PI * 2), ctx.toon(0x5a3a2a));
      roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.55);
      roof.position.y = 9;
      barn.add(walls, roof);
      barn.position.set(-110, 0, -25);
      barn.rotation.y = 0.7;
      ctx.add(barn);

      const s0 = S[track.nearestSample(new THREE.Vector3(-62, 0, -47))];
      const lat = -(s0.hw + s0.sh + 6); // opposite side to the barn
      const g = new THREE.Group();
      g.position.set(s0.x + s0.rx * lat, 0, s0.z + s0.rz * lat);
      g.rotation.y = s0.yaw - Math.PI / 2;
      const fanGeo = new THREE.SphereGeometry(0.45, 8, 6);
      const fanMats = [0xff3b3b, 0xffffff, 0xff6fd2, 0x7dff2f, 0x19f7ff].map((c) => ctx.toon(c));
      for (let r = 0; r < 4; r++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(34, 1.4, 2.4), ctx.toon(r % 2 ? 0x2a7dff : 0xffe81a));
        step.position.set(0, 0.7 + r * 1.4, -r * 2.4);
        g.add(step);
        for (let c = 0; c < 13; c++) {
          const fan = new THREE.Mesh(fanGeo, fanMats[(c + r) % 5]);
          fan.position.set(-15 + c * 2.5 + rand(-0.4, 0.4), 1.9 + r * 1.4, -r * 2.4);
          g.add(fan);
          ctx.onTick((t) => { fan.position.y = 1.9 + r * 1.4 + Math.max(0, Math.sin(t * 6 + c + r * 2)) * 0.35; });
        }
      }
      ctx.add(g);
    }
    ctx.sign('BRIDGE!', -14, 22, -16, Math.PI / 4 + Math.PI, 12, 3.5, '#ff2fd6', '#fff');

    // distant hills, clouds drifting, hot-air balloons bobbing, a big smiling sun
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.mountain(Math.cos(a) * 560, Math.sin(a) * 560, rand(60, 120), rand(50, 120), [0x4fae5a, 0x3e9a4f, 0x6fc06a][i % 3]);
    }
    for (let i = 0; i < 14; i++) {
      const c = ctx.cloud(rand(-500, 500), rand(70, 130), rand(-500, 500), rand(4, 8));
      const x0 = c.position.x, sp = rand(2, 5);
      ctx.onTick((t) => { c.position.x = ((x0 + t * sp + 600) % 1200) - 600; });
    }
    const balloonColors = [0xff3b3b, 0xffe81a, 0x2a7dff, 0xff6fd2];
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Group();
      const env = new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), ctx.toon(balloonColors[i % 4]));
      env.scale.y = 1.2;
      const basket = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), ctx.toon(0x8a5a2a));
      basket.position.y = -7.5;
      b.add(env, basket);
      const x = rand(-260, 260), z = rand(-200, 200), y = rand(50, 90);
      b.position.set(x, y, z);
      ctx.add(b);
      ctx.onTick((t) => { b.position.y = y + Math.sin(t * 0.4 + i) * 3; b.rotation.y = t * 0.2 + i; });
    }
    {
      const sun = new THREE.Mesh(new THREE.CircleGeometry(30, 24), new THREE.MeshBasicMaterial({ color: 0xffe81a, fog: false }));
      sun.position.set(300, 260, 600);
      sun.lookAt(0, 0, 0);
      ctx.add(sun);
      ctx.onTick((t) => { sun.scale.setScalar(1 + Math.sin(t * 1.5) * 0.04); });
    }
  },
});

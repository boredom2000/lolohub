// JELLY JUNGLE - wobbly jelly humps, a spiral climb round a giant jelly tree, tree-top rope bridges,
// a jump off the canopy, a waterfall you drive behind and S-bends home. See CLAUDE.md in this folder.
'use strict';
(function () {
  const P = [];
  const add = (x, z, h, o) => { P.push([x, z, h, o || {}]); return P.length - 1; };

  // start straight, heading east
  add(20, -150, 2);
  add(55, -150, 2);
  const HUMPS = add(88, -150, 2);
  // the wobbly jelly humps: up / down / up / down on a long left curve
  add(116, -150, 6.5);
  add(142, -136, 3);
  add(166, -120, 7);
  add(180, -94, 3);
  add(191, -67, 6.5);
  add(190, -38, 3.5);
  // spiral climb round the big jelly tree: 450 deg, +22 m
  const SPIRAL = P.length;
  const HX = 150, HZ = 10, HR = 44;
  for (let k = 0; k <= 10; k++) {
    const a = (k * Math.PI) / 4;
    add(HX + Math.cos(a) * HR, HZ + Math.sin(a) * HR, 5 + k * 2.2, { bank: 1.8, w: 17 });
  }
  const SPIRAL_END = P.length - 1;
  // tree-top rope bridges (narrow, sagging), heading west
  const BRIDGE = add(110, 51, 26.5, { w: 13, shoulder: 0 });
  add(70, 44, 24.5, { w: 13, shoulder: 0 });
  add(32, 52, 26.5, { w: 13, shoulder: 0 });
  // jump off the canopy
  const RAMP = add(-6, 50, 28, { ramp: true, w: 14, shoulder: 0 });
  add(-32, 50, 32, { gap: true, wall: false, w: 14, shoulder: 0 });
  const LAND = add(-48, 50, 27.5, { w: 16, shoulder: 0 });
  // big banked downhill sweeper to the south
  add(-82, 47, 23.5, { bank: 1.8 });
  add(-114, 32, 19.5, { bank: 1.8 });
  const FALLS = add(-133, 0, 15, { bank: 1.2 });
  // S-bends home: left, right, left
  add(-130, -44, 11, { bank: 1.5 });
  const SBEND = add(-121, -67, 9.5, { bank: 1.5 });
  add(-98, -76, 8.5);
  add(-69, -85, 7.5, { bank: 1.5 });
  add(-60, -106, 6.5, { bank: 1.5 });
  add(-60, -122, 5);
  add(-51, -142, 4.6, { bank: 1.5 }); // was 4: the banked inner edge touched the ground
  add(-28, -151, 2.5);
  LK.registerTrack({
    id: 'jelly-jungle',
    order: 5,
    name: 'JELLY JUNGLE',
    blurb: 'Bouncy jelly hills, rope bridges and a waterfall. Hold on!',
    difficulty: 2,
    seed: 55,
    theme: {
      sky: [0x22b8a0, 0xc8ffb0, 0x3a8a3a],
      fog: 0xb8f0c0, fogNear: 180, fogFar: 700,
      ground: 0x3fae3a,
      road: '#6a3a7a',
      roadLine: 'rgba(170,255,60,0.95)',
      roadDash: 'rgba(255,240,120,0.65)',
      shoulder: 0x7ad84a,
      kerb: [0xff4fa8, 0xaaff3c],
      wall: [0xc8893a, 0x8a5a24],
      wallHeight: 1.1,
      skirt: 0x7a4a24, under: 0x5a3418,
      pillar: 0x8a5a2a, pillarBottom: 0,
      gate: 0xff4fa8, gateBanner: '#2a0a3a',
      hemi: [0xeaffd0, 0x2a6a2a], hemiIntensity: 0.8, sun: 0xfff2c0,
      killY: -10,
    },
    defaults: { width: 16, shoulder: 6, wall: true, bank: 1.1, skirt: 1.6, pillars: true },
    points: P,
  areas: [
    // a wide mushroom clearing
    { at: 0.182, len: 84, width: 36, surf: 'jelly', obstacles: ['mushroom', 'mushroom', 'mud', 'gumdrop'], count: 7 },
  ],
  forks: [
    // up in the canopy the road splits around a garden
    { at: 0.527, len: 96, lanes: [9, 9], island: 7, lift: [3.5, 0], fill: 'jelly', hazards: { lane: 1, type: 'mushroom', n: 2 } },
  ],
    boosts: [
      { cp: RAMP, shift: -6, lane: 0, len: 9 },
      { cp: SPIRAL_END, shift: -4, lane: 0, len: 8 },
      { cp: SBEND + 4, shift: 6, lane: 0, len: 8 },
    ],
    coins: [
      { cp: HUMPS + 1, shift: -4, lane: 0.5, n: 6, gap: 5 },   // over the humps, outside line
      { cp: SPIRAL + 3, shift: 0, lane: -0.6, n: 6, gap: 4 },  // tight inside of the spiral
      { cp: SPIRAL + 7, shift: 0, lane: -0.6, n: 5, gap: 4 },
      { cp: BRIDGE + 1, shift: -6, lane: 0, n: 6, gap: 4 },    // middle of the rope bridge
      { cp: RAMP, shift: 4, lane: 0, n: 5, gap: 4 },           // up the ramp, into the air
      { cp: FALLS, shift: -8, lane: 0.65, n: 6, gap: 4 },      // right under the waterfall
      { cp: SBEND + 1, shift: -6, lane: 0, n: 6, gap: 4 },     // through the S-bends
    ],
    itemBoxes: [
      { cp: 1, shift: 6 },
      { cp: SPIRAL_END, shift: 6 },
      { cp: SBEND, shift: -10 },
    ],
    scenery(ctx) {
      const { THREE, rand, track } = ctx;
      const S = track.s;
      const sampleOf = (cp) => track.nearestSample(track.ctrl[cp].v);
      const ticks = [];
      ctx.onTick((t, dt) => { for (let i = 0; i < ticks.length; i++) ticks[i](t, dt); });

      // ---- jungle: big round trees in jungle greens, some tall palms-ish
      const jungle = [];
      ctx.scatter(230, 30, 420, 6, (x, z) => jungle.push({ x, z, s: rand(1.3, 2.6) }));
      ctx.along(16, 5, (x, z) => { if (ctx.rng() < 0.55) jungle.push({ x, z, s: rand(1.1, 1.9) }); });
      ctx.trees(jungle, 'round', { trunk: 0x6a4020, crown: [0x1f9a3a, 0x2fbf4a, 0x0f7a3a, 0x58c83a] });

      // big hills of jungle far away
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + rand(-0.2, 0.2), d = rand(470, 620);
        ctx.mountain(Math.cos(a) * d, Math.sin(a) * d, rand(70, 130), rand(70, 140), [0x2a8a3a, 0x1f7a4a, 0x3a9a2a][i % 3]);
      }

      // ---- the giant jelly tree in the middle of the spiral (trunk + wobbling jelly crown)
      {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(5, 8, 40, 10), ctx.toon(0x7a4a24));
        trunk.position.set(HX, 20, HZ);
        ctx.add(trunk);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(20, 18, 12), ctx.toon(0x5fff6a, 0x0a4a10));
        crown.position.set(HX, 46, HZ);
        ctx.add(crown);
        const blobs = [];
        const cols = [0xff4fa8, 0xffd21a, 0x4fc8ff, 0xff7a1a];
        for (let k = 0; k < 4; k++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), ctx.toon(cols[k], 0x220022));
          const a = k * Math.PI / 2;
          b.position.set(HX + Math.cos(a) * 16, 52, HZ + Math.sin(a) * 16);
          ctx.add(b); blobs.push(b);
        }
        ticks.push((t) => {
          const w = Math.sin(t * 2.2) * 0.07;
          crown.scale.set(1 + w, 1 - w, 1 + w);
          blobs.forEach((b, k) => { const v = Math.sin(t * 3 + k * 1.6) * 0.12; b.scale.set(1 + v, 1 - v, 1 + v); });
        });
      }

      // ---- wobbly jelly hills beside the humps
      {
        const geo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        const cols = [0xff4fa8, 0xffd21a, 0x4fc8ff, 0xb05aff, 0xff7a1a, 0x7aff5a];
        const mats = cols.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, transparent: true, opacity: 0.85 }));
        const hills = [];
        const i0 = sampleOf(HUMPS), i1 = sampleOf(SPIRAL);
        for (let i = i0; i < i1; i += 5) {
          const s = S[i];
          for (const side of [-1, 1]) {
            const off = s.hw + s.sh + rand(5, 14);
            const x = s.x + s.rx * side * off, z = s.z + s.rz * side * off;
            if (!ctx.free(x, z, 3)) continue;
            const m = new THREE.Mesh(geo, mats[hills.length % mats.length]);
            const r = rand(4, 8);
            m.position.set(x, 0, z);
            m.scale.set(r, r * 0.8, r);
            m.userData = { r, ph: rand(0, 6) };
            ctx.add(m); hills.push(m);
          }
        }
        ticks.push((t) => {
          for (const m of hills) {
            const w = Math.sin(t * 4 + m.userData.ph) * 0.1, r = m.userData.r;
            m.scale.set(r * (1 + w), r * 0.8 * (1 - w * 1.4), r * (1 + w));
          }
        });
      }

      // ---- giant jelly-bean flowers that wobble
      {
        const stemGeo = new THREE.CylinderGeometry(0.35, 0.5, 1, 6);
        stemGeo.translate(0, 0.5, 0);
        const stemMat = ctx.toon(0x3ad84a);
        const beanGeo = new THREE.CapsuleGeometry(0.9, 1.6, 4, 8);
        const centreGeo = new THREE.SphereGeometry(1.2, 10, 8);
        const centreMat = ctx.toon(0xffee44);
        const beanMats = [0xff3b6a, 0xffa01a, 0xb05aff, 0x4fc8ff, 0xff4fa8].map((c) => ctx.toon(c));
        const flowers = [];
        let tries = 0;
        while (flowers.length < 22 && tries++ < 400) {
          const i = Math.floor(rand(0, S.length)), s = S[i];
          if (s.y > 6 || s.gap) continue;
          const side = rand(0, 1) < 0.5 ? -1 : 1, off = s.hw + s.sh + rand(3, 9);
          const x = s.x + s.rx * side * off, z = s.z + s.rz * side * off;
          if (!ctx.free(x, z, 2)) continue;
          const h = rand(6, 11);
          const g = new THREE.Group();
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.y = h;
          g.add(stem);
          const head = new THREE.Group();
          head.position.y = h;
          head.add(new THREE.Mesh(centreGeo, centreMat));
          const bm = beanMats[flowers.length % beanMats.length];
          for (let k = 0; k < 5; k++) {
            const b = new THREE.Mesh(beanGeo, bm);
            const a = (k / 5) * Math.PI * 2;
            b.position.set(Math.cos(a) * 2, 0, Math.sin(a) * 2);
            b.rotation.set(0, -a, Math.PI / 2);
            head.add(b);
          }
          head.rotation.x = -0.5;
          g.add(head);
          g.position.set(x, 0, z);
          g.rotation.y = Math.atan2(s.x - x, s.z - z);
          g.userData = { head, ph: rand(0, 6), sp: rand(1.6, 2.6) };
          ctx.add(g); flowers.push(g);
        }
        ticks.push((t) => {
          for (const f of flowers) {
            const u = f.userData, w = Math.sin(t * u.sp + u.ph);
            f.rotation.z = w * 0.12;
            u.head.rotation.y = t * 0.8 + u.ph;
            const sq = Math.sin(t * u.sp * 2 + u.ph) * 0.08;
            u.head.scale.set(1 + sq, 1 - sq, 1 + sq);
          }
        });
      }

      // ---- tree-top rope bridges: big trunks with canopies at the bridge ends, rope posts, swaying vines
      {
        const iB = sampleOf(BRIDGE - 1), iR = sampleOf(RAMP + 1);
        const posts = [];
        for (let i = iB; i < iR; i += 3) {
          const s = S[i];
          if (s.gap) continue;
          for (const side of [-1, 1]) {
            const lat = side * (s.hw + 0.3);
            posts.push({ x: s.x + s.rx * lat, y: s.y + lat * s.sb + 1, z: s.z + s.rz * lat, color: 0x8a5a24 });
          }
        }
        ctx.instanced(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 5), ctx.toon(0xffffff), posts);
        // giant trunks on both sides of each bridge end, with canopy blobs
        const bigs = [];
        for (const cp of [BRIDGE, BRIDGE + 1, BRIDGE + 2, RAMP]) {
          const s = S[sampleOf(cp)];
          for (const side of [-1, 1]) {
            const lat = side * (s.hw + 6);
            const x = s.x + s.rx * lat, z = s.z + s.rz * lat;
            if (ctx.free(x, z, 2.5)) bigs.push({ x, z, top: s.y + 10 });
          }
        }
        const trunkMat = ctx.toon(0x6a4020);
        const canopyMat = ctx.toon(0x2fbf4a, 0x0a3a0a);
        const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
        const canopies = [];
        for (const b of bigs) {
          const tr = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.6, b.top, 8), trunkMat);
          tr.position.set(b.x, b.top / 2, b.z);
          ctx.add(tr);
          canopies.push({ x: b.x, y: b.top + 2, z: b.z, s: rand(7, 9) });
        }
        ctx.instanced(canopyGeo, canopyMat, canopies);
        // vines hanging from the canopies, swaying
        const vineGeo = new THREE.CylinderGeometry(0.15, 0.15, 1, 4);
        vineGeo.translate(0, -0.5, 0);
        const vineMat = ctx.toon(0x1f8a2a);
        const vines = [];
        for (const c of canopies) {
          for (let k = 0; k < 3; k++) {
            const v = new THREE.Mesh(vineGeo, vineMat);
            v.position.set(c.x + rand(-4, 4), c.y - 3, c.z + rand(-4, 4));
            v.scale.y = rand(8, 16);
            v.userData.ph = rand(0, 6);
            ctx.add(v); vines.push(v);
          }
        }
        ticks.push((t) => { for (const v of vines) { v.rotation.x = Math.sin(t * 1.3 + v.userData.ph) * 0.15; v.rotation.z = Math.cos(t * 1.1 + v.userData.ph) * 0.1; } });
        const sL = S[sampleOf(BRIDGE)];
        ctx.sign('ROPE BRIDGE!', sL.x + 4, sL.y + 9, sL.z, Math.PI / 2, 12, 3, '#6a3a1a', '#aaff3c');
      }

      // ---- the waterfall you drive behind: cliff on the outside, overhang, falling curtain on the inside
      {
        const iF = sampleOf(FALLS);
        const s = S[iF];
        const yaw = s.yaw;
        const g = new THREE.Group();
        const rock = ctx.lambert(0x6a7a6a);
        // world = s + r * lat; here (heading south) lat > 0 is the inside (east), lat < 0 the outside (west)
        const hwAll = s.hw + s.sh;
        const cliffLat = -(hwAll + 7);
        const cliff = new THREE.Mesh(new THREE.BoxGeometry(14, s.y + 30, 60), rock);
        cliff.position.set(s.x + s.rx * cliffLat, (s.y + 30) / 2, s.z + s.rz * cliffLat);
        cliff.rotation.y = yaw;
        g.add(cliff);
        // overhang ledge over the road
        const lipLat = hwAll + 2.5;
        const ledgeW = lipLat + hwAll;
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(ledgeW, 3, 34), rock);
        const ledgeLat = (lipLat - hwAll) / 2;
        ledge.position.set(s.x + s.rx * ledgeLat, s.y + 14, s.z + s.rz * ledgeLat);
        ledge.rotation.y = yaw;
        g.add(ledge);
        // water curtain on the inside edge, from the ledge lip down to a pool
        const c = document.createElement('canvas');
        c.width = 64; c.height = 128;
        const gc = c.getContext('2d');
        gc.fillStyle = 'rgba(120,220,255,0.55)'; gc.fillRect(0, 0, 64, 128);
        for (let k = 0; k < 40; k++) {
          gc.fillStyle = `rgba(255,255,255,${0.3 + (k % 3) * 0.2})`;
          gc.fillRect((k * 37) % 64, (k * 53) % 128, 3, 18 + (k % 4) * 10);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(4, 2);
        const waterMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
        const fallH = s.y + 14;
        const water = new THREE.Mesh(new THREE.PlaneGeometry(34, fallH), waterMat);
        water.position.set(s.x + s.rx * lipLat, fallH / 2, s.z + s.rz * lipLat);
        water.rotation.y = yaw + Math.PI / 2;
        g.add(water);
        // a jelly pool with bobbing foam where the water lands
        const pool = new THREE.Mesh(new THREE.CircleGeometry(12, 20), new THREE.MeshLambertMaterial({ color: 0x4fc8ff, emissive: 0x0a4a6a }));
        pool.rotation.x = -Math.PI / 2;
        const poolLat = lipLat + 9;
        pool.position.set(s.x + s.rx * poolLat, 0.08, s.z + s.rz * poolLat);
        g.add(pool);
        const foam = [];
        const foamMat = ctx.toon(0xffffff);
        for (let k = 0; k < 10; k++) {
          const f = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), foamMat);
          const along = -15 + k * 3.3, lat = lipLat + 1.5;
          f.position.set(s.x + s.rx * lat + s.tx * along, 0.6, s.z + s.rz * lat + s.tz * along);
          f.userData.ph = k * 0.9;
          g.add(f); foam.push(f);
        }
        ctx.add(g);
        ticks.push((t) => {
          tex.offset.y = (t * 1.6) % 1;
          for (const f of foam) { const v = 0.8 + Math.abs(Math.sin(t * 5 + f.userData.ph)) * 0.8; f.scale.setScalar(v); }
        });
        ctx.sign('SPLASH!', s.x - s.rx * (hwAll + 0.1) - s.tx * 12, s.y + 6, s.z - s.rz * (hwAll + 0.1) - s.tz * 12, yaw + Math.PI / 2, 10, 3, '#4fc8ff', '#fff');
      }

      // ---- fluttering butterflies along the track
      {
        const wing = new THREE.PlaneGeometry(1.2, 0.9);
        wing.translate(0.6, 0, 0);
        const cols = [0xff4fa8, 0xffd21a, 0x4fc8ff, 0xb05aff];
        const flies = [];
        for (let k = 0; k < 24; k++) {
          const s = S[Math.floor(rand(0, S.length))];
          const lat = (rand(0, 1) < 0.5 ? -1 : 1) * (s.hw + rand(3, 10));
          const g = new THREE.Group();
          const m = new THREE.MeshBasicMaterial({ color: cols[k % 4], side: THREE.DoubleSide });
          const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m);
          r.scale.x = -1;
          g.add(l); g.add(r);
          g.userData = { l, r, x: s.x + s.rx * lat, y: Math.max(2, s.y) + rand(2, 5), z: s.z + s.rz * lat, ph: rand(0, 6) };
          ctx.add(g); flies.push(g);
        }
        ticks.push((t) => {
          for (const f of flies) {
            const u = f.userData, a = t * 0.7 + u.ph;
            f.position.set(u.x + Math.cos(a) * 3, u.y + Math.sin(t * 2 + u.ph), u.z + Math.sin(a) * 3);
            f.rotation.y = -a;
            const fl = Math.sin(t * 18 + u.ph) * 1.1;
            u.l.rotation.y = fl; u.r.rotation.y = -fl;
          }
        });
      }

      ctx.sign('BOING BOING!', S[sampleOf(HUMPS)].x, 9, S[sampleOf(HUMPS)].z - 14, 0, 12, 3, '#ff4fa8', '#ffee44');
      const sj = S[sampleOf(RAMP)];
      ctx.sign('JUMP!', sj.x - 6, sj.y + 8, sj.z - 9, -Math.PI / 2, 8, 3, '#ffd21a', '#2a0a3a');
    },
  });
})();

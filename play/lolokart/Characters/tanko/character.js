// TANKO - see CLAUDE.md in this folder for the design notes.
// A huge grumpy construction mech: bulldozer on tank treads, front blade, folded crane arm, two exhaust stacks,
// a cracked-windshield cabin with a boxy robot head (two big headlight eyes) inside. Leaks black-green oil goo.
// Style family: heavy industrial (blocky steel, hazard stripes, pistons, bolts). Built at size 1.2 (~2.5 x 3.7 m).
'use strict';
LK.registerCharacter({
  id: 'tanko', order: 6, name: 'TANKO', label: 'GRUMPY DOZER',
  tagline: 'Out of my way. I am literally a bulldozer.',
  color: 0xffc21a, accent: 0x2a2a2e,
  stats: { maxSpeed: 32.0, accel: 8.0, handling: 0.98, weight: 1.55 },
  signature: 'goo',
  voice: { pitch: 0.62, horn: 'honk' },
  emoji: '🚜',
  size: 1.2,
  build(body, kit, def) {
    const { G, part } = kit;
    const YEL = 0xffc21a, DARK = 0x2a2a2e, STEEL = 0x6c7078, CHROME = 0xd8dde6, TREAD = 0x3a3a40;
    const GOO = 0x1c2a16, GOO_HI = 0x6ad62a;
    const NO = { outline: false };
    const PI = Math.PI;

    // ---- tank treads around the wheels (wheels show through the open sides) ----
    const WR = 0.56, WZ = 1.0, WX = 1.0;
    kit.wheel(body, WR, 0.4, -WX, WZ, true); kit.wheel(body, WR, 0.4, WX, WZ, true);
    kit.wheel(body, WR, 0.4, -WX, -WZ, false); kit.wheel(body, WR, 0.4, WX, -WZ, false);
    const cleats = [];
    const arc = new THREE.TorusGeometry(0.5, 0.06, 6, 12, PI);
    for (const sx of [-1, 1]) {
      const x = sx * WX;
      part(body, arc, TREAD, x, WR, WZ, { rot: [0, -PI / 2, -PI / 2], scale: [1, 1, 4] });   // front curve
      part(body, arc, TREAD, x, WR, -WZ, { rot: [0, -PI / 2, PI / 2], scale: [1, 1, 4] });   // back curve
      part(body, G.box(0.48, 0.12, 2 * WZ), TREAD, x, WR + 0.5, 0, NO);                         // top run
      part(body, G.box(0.48, 0.12, 2 * WZ), TREAD, x, 0.06, 0, NO);                             // bottom run
      for (let i = 0; i < 2; i++) {                                                          // cleats that crawl
        cleats.push(part(body, G.box(0.5, 0.05, 0.12), 0x55555c, x, WR + 0.58, -0.5 + i * 1.0, NO));
      }
      // yellow fender with a hazard-striped edge over each tread
      part(body, G.box(0.58, 0.08, 2.4), YEL, x, 1.27, 0);
    }

    // ---- chassis ----
    part(body, G.box(1.55, 0.6, 2.7), YEL, 0, 0.95, 0);

    // ---- front blade (lifts in turns / boost) ----
    const blade = new THREE.Group();
    blade.position.set(0, 0.7, 1.3);
    body.add(blade);
    part(blade, G.box(2.7, 0.85, 0.16), YEL, 0, 0, 0.6, { rot: [-0.15, 0, 0] });
    part(blade, G.box(2.5, 0.24, 0.04), DARK, 0, 0.1, 0.7, { ...NO, rot: [-0.15, 0, 0] });   // hazard band
    for (let i = 0; i < 3; i++) part(blade, G.box(0.2, 0.3, 0.045), YEL, -0.8 + i * 0.8, 0.1, 0.71, { ...NO, rot: [-0.15, 0, 0.6] });
    part(blade, G.box(2.75, 0.1, 0.22), CHROME, 0, -0.44, 0.67, NO);                             // cutting edge
    const bladeRods = [];
    for (const sx of [-1, 1]) {
      part(body, G.cyl(0.09, 0.09, 0.6, 10), DARK, sx * 0.45, 1.2, 1.25, { ...NO, rot: [1.1, 0, 0] });  // hydraulic barrel
      bladeRods.push(part(blade, G.cyl(0.05, 0.05, 0.6, 8), CHROME, sx * 0.45, 0.4, 0.15, { ...NO, rot: [1.1, 0, 0] }));
    }
    // oil goo stuck on the blade
    const gooBlobs = [];
    gooBlobs.push(part(blade, G.sph(0.18, 10, 8), GOO, 0.7, -0.3, 0.72, { ...NO, scale: [1.4, 0.6, 0.5] }));

    // ---- cabin: open roll cage + cracked windshield (the head pokes out the top) ----
    for (const sx of [-1, 1]) for (const z of [-0.3, 0.75]) part(body, G.box(0.1, 1.45, 0.1), DARK, sx * 0.7, 1.95, z, NO);
    for (const z of [-0.3, 0.75]) part(body, G.box(1.5, 0.1, 0.1), DARK, 0, 2.67, z, NO);   // thin roll-cage bars (no roof)
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xaee6ff, transparent: true, opacity: 0.28, depthWrite: false });
    part(body, G.box(1.3, 1.1, 0.03), 0, 0, 1.85, 0.78, { mat: glassMat, outline: false });
    for (const [x, y, len, a] of [[0.25, 2.05, 0.5, 0.7], [0.42, 1.95, 0.35, -0.5]]) {
      part(body, G.box(len, 0.02, 0.02), 0xffffff, x, y, 0.8, { ...NO, rot: [0, 0, a] });     // the crack
    }

    // ---- the robot inside: torso, arms on levers, boxy head ----
    part(body, G.box(0.95, 1.4, 0.6), STEEL, 0, 1.9, 0.1, NO);                              // tall torso = neck up
    for (const sx of [-1, 1]) {
      part(body, G.cyl(0.08, 0.08, 0.55, 8), CHROME, sx * 0.48, 1.5, 0.4, { ...NO, rot: [1.2, 0, 0] }); // piston arms
    }
    const head = new THREE.Group();
    head.position.set(0, 2.85, 0.15);
    body.add(head);
    const skull = new THREE.Group();                                                          // shakes when hit
    head.add(skull);
    part(skull, G.box(0.95, 0.6, 0.62), 0x9aa0aa, 0, 0, 0);
    part(skull, G.box(0.99, 0.1, 0.66), YEL, 0, 0.3, 0, NO);                                  // yellow hard-hat brim stripe
    part(skull, G.box(0.82, 0.42, 0.04), 0x111116, 0, 0.0, 0.32, NO);                        // visor
    const eyes = [];
    for (const sx of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(sx * 0.2, 0.02, 0.33);
      skull.add(e);
      part(e, G.cyl(0.16, 0.16, 0.06, 16), 0xfff2a0, 0, 0, 0, { rot: [PI / 2, 0, 0], emissive: 0x887722, outlineScale: 1.15 });
      part(e, G.cyl(0.07, 0.07, 0.02, 10), 0x111111, 0, -0.02, 0.04, { ...NO, rot: [PI / 2, 0, 0] });
      eyes.push(e);
      part(skull, G.box(0.32, 0.08, 0.08), DARK, sx * 0.2, 0.2, 0.34, { ...NO, rot: [0, 0, sx * 0.38] }); // grumpy brow
    }
    part(skull, G.box(0.36, 0.1, 0.02), 0x9a9aa2, 0, -0.18, 0.35, NO); // grille mouth
    part(skull, G.box(0.6, 0.22, 0.03), 0x39ff6a, 0, -0.02, -0.32, { ...NO, emissive: 0x1a9a30 }); // glowing back vent (seen from behind)
    part(skull, G.box(0.04, 0.3, 0.04), DARK, -0.38, 0.45, -0.2, NO);                            // antenna

    // ---- engine block at the back: square back, hazard stripes, grille, lights ----
    part(body, G.box(1.95, 0.85, 1.1), YEL, 0, 1.6, -1.05);
    part(body, G.box(1.95, 0.24, 0.04), DARK, 0, 1.88, -1.61, NO);
    for (let i = 0; i < 4; i++) part(body, G.box(0.18, 0.3, 0.045), YEL, -0.75 + i * 0.5, 1.88, -1.62, { ...NO, rot: [0, 0, 0.6] });
    for (let i = 0; i < 1; i++) part(body, G.box(1.0, 0.1, 0.04), DARK, 0, 1.45 + i * 0.16, -1.61, NO);
    for (const sx of [-1, 1]) part(body, G.box(0.22, 0.16, 0.06), 0xff2a1a, sx * 0.75, 1.4, -1.61, { ...NO, emissive: 0x661008 });
    part(body, G.box(2.1, 0.28, 0.22), DARK, 0, 0.85, -1.45);                                // rear bumper
    kit.flame(body, 0, 0.85, -1.6, 1.1);
    // engine pistons on top (pump with throttle and speed)
    const pistons = [];
    for (const sx of [-1, 1]) {
      part(body, G.cyl(0.11, 0.11, 0.25, 10), DARK, sx * 0.38, 2.15, -0.75, NO);
      pistons.push(part(body, G.cyl(0.06, 0.06, 0.4, 8), CHROME, sx * 0.38, 2.3, -0.75, NO));
    }
    // two exhaust stacks with rain-cap flaps + smoke puffs
    const flaps = [], puffs = [];
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x55555a, transparent: true, opacity: 0.7, depthWrite: false });
    for (const sx of [-1, 1]) {
      part(body, G.cyl(0.11, 0.13, 1.1, 10), DARK, sx < 0 ? -0.9 : 0.8, 2.55, -1.3);
      const fp = new THREE.Group();
      fp.position.set(sx < 0 ? -0.9 : 0.8, 3.1, -1.43);
      body.add(fp);
      part(fp, G.box(0.28, 0.03, 0.28), STEEL, 0, 0, 0.13, NO);
      flaps.push(fp);
      for (let i = 0; i < 1; i++) {
        const p = new THREE.Mesh(G.sph(0.11, 8, 6), smokeMat);
        p.position.set(sx * 0.75, 3.2, -1.3);
        body.add(p);
        puffs.push({ m: p, x: sx < 0 ? -0.9 : 0.8, ph: sx > 0 ? 0.5 : 0 });
      }
    }

    // ---- folded crane arm (boom up from the back, stick folded forward over the roof) ----
    const crane = new THREE.Group();
    crane.position.set(-0.7, 2.05, -1.4);
    body.add(crane);
    part(crane, G.cyl(0.25, 0.3, 0.2, 12), DARK, 0, 0.05, 0, NO);
    part(crane, G.box(0.26, 0.26, 1.25), YEL, 0, 0.6, 0.27, { rot: [-1.14, 0, 0] });         // boom
    part(crane, G.cyl(0.05, 0.05, 0.9, 8), CHROME, 0, 0.55, 0.45, { ...NO, rot: [-1.0, 0, 0] }); // boom ram
    const stick = new THREE.Group();
    stick.position.set(0, 1.2, 0.5);
    crane.add(stick);
    part(stick, G.box(0.2, 0.2, 1.05), YEL, 0, -0.17, 0.5, { rot: [0.34, 0, 0] });
    const bucket = new THREE.Group();
    bucket.position.set(0, -0.35, 1.0);
    stick.add(bucket);
    part(bucket, G.box(0.5, 0.3, 0.32), DARK, 0, -0.1, 0.05);

    // ---- warning beacon on top of the head (spins while holding GOO) ----
    const beaconMat = new THREE.MeshToonMaterial({ color: 0xff8a1a, emissive: 0x000000, transparent: true, opacity: 0.8 });
    part(skull, G.sph(0.15, 12, 8), 0, 0, 0.38, -0.05, { mat: beaconMat, scale: [1, 1.2, 1] });
    const beam = new THREE.Group();
    beam.position.set(0, 0.4, -0.05);
    skull.add(beam);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.0, depthWrite: false });
    const bm = new THREE.Mesh(G.box(0.9, 0.06, 0.12), beamMat);
    bm.position.x = 0.45;
    beam.add(bm);

    // ---- black-green oil goo dripping off the back and the bumper ----
    const drips = [];
    for (const [x, y, z, len] of [[-0.55, 1.18, -1.63, 1.0], [0.3, 1.18, -1.63, 1.4], [0.85, 0.7, -1.5, 0.8]]) {
      const d = part(body, G.cap(0.07, 0.22), GOO, x, y, z, NO);
      drips.push({ m: d, y, base: len, x });
    }
    gooBlobs.push(part(body, G.sph(0.2, 10, 8), GOO, -0.5, 2.12, -1.1, { ...NO, scale: [1.3, 0.4, 1] }));  // puddle on top
    gooBlobs.push(part(body, G.sph(0.16, 10, 8), GOO, 0.79, 1.25, 0.5, { ...NO, scale: [0.4, 0.9, 1.3] })); // side smear
    part(body, G.sph(0.05, 6, 4), GOO_HI, -0.42, 2.17, -1.05, NO);                                 // oily shine

    body.userData.head = head;
    let prevFs = 0, thr = 0, prevHits = 0, shake = 0, lift = 0, roll = 0;
    body.userData.anim.push((t, dt, k) => {
      const fs = k.fs || 0, sp = Math.min(1, Math.abs(fs) / 30), st = k.steerVis || 0;
      if (dt > 0) thr += (Math.max(0, Math.min(1, (fs - prevFs) / dt / 6)) - thr) * Math.min(1, dt * 6);
      prevFs = fs;
      const boost = (k.boostT || 0) > 0 ? 1 : 0;
      // treads crawl with speed
      roll = (roll + fs * (dt || 0) * 0.5) % 2;
      for (let i = 0; i < cleats.length; i++) cleats[i].position.z = -0.95 + ((i % 2) + roll + 2) % 2 * 0.95;
      // pistons pump: faster with speed, harder with throttle
      const pf = t * (5 + sp * 18);
      pistons[0].position.y = 2.3 + Math.sin(pf) * (0.04 + thr * 0.12);
      pistons[1].position.y = 2.3 + Math.sin(pf + PI) * (0.04 + thr * 0.12);
      // blade lifts in turns and while boosting
      const want = Math.min(1, Math.abs(st) * 0.8 + boost);
      lift += (want - lift) * Math.min(1, (dt || 0.016) * 5);
      blade.rotation.x = -lift * 0.35;
      blade.position.y = 0.7 + lift * 0.18;
      for (const r of bladeRods) r.scale.y = 1 - lift * 0.3;
      // exhaust flaps chatter and smoke puffs rise (more with throttle / boost)
      const rate = 1.2 + thr * 2.5 + boost * 2;
      for (let i = 0; i < flaps.length; i++) flaps[i].rotation.x = -(0.15 + (0.3 + thr * 0.6) * Math.abs(Math.sin(t * (8 + thr * 14) + i)));
      for (const p of puffs) {
        const f = (t * rate + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(f * 5 + p.ph * 7) * 0.08, 3.2 + f * 0.9, -1.3 - f * (0.3 + sp * 1.2));
        p.m.scale.setScalar((0.35 + f * (0.9 + boost)) * (1 - f * f * 0.6));
      }
      // crane arm sways into turns, bucket jiggles on bumps
      crane.rotation.z = -st * 0.08; crane.rotation.y = -0.1;
      bucket.rotation.x = Math.sin(t * 11) * 0.06 * sp;
      // warning beacon spins and glows while holding GOO
      const goo = k.item === 'goo';
      beam.rotation.y = goo ? t * 9 : 0;
      beamMat.opacity = goo ? 0.55 : 0;
      beaconMat.emissive.setHex(goo ? (Math.sin(t * 18) > 0 ? 0xff6a00 : 0x803000) : 0x000000);
      // oil drips stretch and wobble
      for (const d of drips) {
        const s = d.base * (1 + 0.45 * Math.sin(t * 2.2 + d.x * 4) + sp * 0.5);
        d.m.scale.set(1 + 0.15 * Math.sin(t * 7 + d.x), s, 1);
        d.m.position.y = d.y - 0.18 * s;
      }
      for (let i = 0; i < gooBlobs.length; i++) gooBlobs[i].rotation.y = Math.sin(t * 3 + i * 2) * 0.25;
      // visor shakes and eyes squint when hit
      const hits = k.hitsTaken || 0;
      if (hits > prevHits) shake = 0.8;
      prevHits = hits;
      if ((k.spinT || 0) > 0 || (k.flipT || 0) > 0) shake = Math.max(shake, 0.4);
      shake = Math.max(0, shake - (dt || 0.016));
      skull.rotation.z = Math.sin(t * 45) * 0.18 * shake;
      skull.position.x = Math.sin(t * 38) * 0.05 * shake;
      const squint = shake > 0 ? 0.35 : 1 - 0.25 * thr;               // grumpy squint when pushing hard
      for (const e of eyes) { e.scale.y = squint; e.position.x = Math.sign(e.position.x) * 0.2 - st * 0.03; }
      head.position.y = 2.85 + Math.sin(t * 20) * 0.01 * (1 + sp * 2);  // engine rumble
    });
  },
});

// JINX - see CLAUDE.md in this folder for the design notes.
// A chameleon trickster in a hollow-log kart: big leaf spoiler, vine-wrapped wheels, a jester collar of leaves,
// a crested head with two cone eyes that swivel on their own, and a tail curled into a big spiral.
// Style family: jungle trickster (leaves, vines, curly spirals, knobbly bumps, colour-shifting skin).
'use strict';
LK.registerCharacter({
  id: 'jinx', order: 8, name: 'JINX', label: 'SNEAKY CHAMELEON',
  tagline: "You can't beat what you can't see. Blep!",
  color: 0x38e04a, accent: 0xff2fa8,
  stats: { maxSpeed: 31.6, accel: 11, handling: 0.8, weight: 1.0 },
  signature: 'ghost',
  size: 1.05,
  voice: { pitch: 1.3, horn: 'blep' },
  emoji: '🦎',
  build(body, kit, def) {
    const { G, part } = kit;
    const MAGENTA = def.accent, ORANGE = 0xff8a1a, BARK = 0x7a4a24, BARK2 = 0x5a3418, WOOD = 0xe0b070;
    const LEAF = 0x1f9a3a, LEAF2 = 0x6ad84a, VINE = 0x2e8a2a, INK = 0x15101f;
    const anim = body.userData.anim;
    const grad = kit.toon(0xffffff).gradientMap;

    // Own skin materials (not kit.toon: that cache is shared with every kart). Colours change in the anim.
    const skinMat = new THREE.MeshToonMaterial({ color: def.color, gradientMap: grad });
    const skin2Mat = new THREE.MeshToonMaterial({ color: 0x1fa83a, gradientMap: grad });
    const ghostMat = new THREE.MeshToonMaterial({ color: def.color, gradientMap: grad, emissive: 0x222222,
      transparent: true, opacity: 0.45, depthWrite: false });
    const skinMeshes = [];   // [mesh, its normal skin material]
    const skin = (parent, geo, x, y, z, opts, mat) => {
      const m = part(parent, geo, 0, x, y, z, Object.assign({ mat: mat || skinMat }, opts));
      skinMeshes.push([m, mat || skinMat]);
      return m;
    };

    // ---- hollow-log kart ----
    part(body, G.cyl(0.62, 0.62, 2.6, 16), BARK, 0, 0.78, 0, { rot: [Math.PI / 2, 0, 0] });      // the log
    part(body, G.sph(0.5, 14, 8), INK, 0, 1.36, 0.05, { scale: [0.95, 0.12, 1.75], outline: false }); // seat hole on top
    // front end: tree rings
    part(body, G.cyl(0.6, 0.6, 0.06, 16), WOOD, 0, 0.78, 1.3, { rot: [Math.PI / 2, 0, 0] });
    part(body, G.cyl(0.38, 0.38, 0.07, 14), 0xc08a4a, 0, 0.78, 1.31, { rot: [Math.PI / 2, 0, 0], outline: false });
    part(body, G.cyl(0.14, 0.14, 0.08, 10), BARK2, 0, 0.78, 1.32, { rot: [Math.PI / 2, 0, 0], outline: false });
    // rear end: hollow (dark hole + wooden rim)
    part(body, G.cyl(0.6, 0.6, 0.06, 16), WOOD, 0, 0.78, -1.3, { rot: [Math.PI / 2, 0, 0] });
    part(body, G.cyl(0.44, 0.44, 0.07, 14), 0x2a160a, 0, 0.78, -1.31, { rot: [Math.PI / 2, 0, 0], outline: false });
    // knobbly knots on the bark
    part(body, G.sph(0.13, 8, 6), BARK2, 0.58, 0.95, 0.55, { outline: false });
    part(body, G.sph(0.1, 8, 6), BARK2, -0.6, 0.7, -0.45, { outline: false });
    // two vines wrapped around the log
    for (const [z, tz] of [[0.75, 0.35], [-0.65, -0.3]]) {
      const v = new THREE.Mesh(new THREE.TorusGeometry(0.635, 0.05, 6, 20), kit.toon(VINE));
      v.position.set(0, 0.78, z); v.rotation.set(0, tz, 0);
      body.add(v);
    }
    // a little sprout on the front of the log
    part(body, G.cyl(0.03, 0.04, 0.35, 6), VINE, -0.3, 1.5, 1.0, { rot: [0.3, 0, 0.3], outline: false });
    const sprout = part(body, G.sph(1, 10, 6), LEAF2, -0.38, 1.68, 1.08, { scale: [0.1, 0.03, 0.2], rot: [0.5, 0.6, 0], outline: false });
    // firefly headlights
    for (const sx of [-1, 1]) part(body, G.sph(0.11, 10, 8), 0xfff27a, sx * 0.36, 1.0, 1.36, { emissive: 0xffb000, outline: false });
    // bamboo exhaust under the spoiler
    part(body, G.cyl(0.12, 0.12, 0.5, 10), 0xc8d86a, -0.3, 0.95, -1.4, { rot: [Math.PI / 2 - 0.2, 0, 0] });
    kit.flame(body, -0.3, 1.0, -1.6, 0.85);

    // big leaf spoiler on two vine stalks
    const spoiler = new THREE.Group();
    spoiler.position.set(0, 1.62, -1.62);
    body.add(spoiler);
    part(spoiler, G.sph(1, 16, 8), LEAF, 0, 0, 0, { scale: [1.05, 0.05, 0.4], rot: [0.12, 0, 0] });
    part(spoiler, G.box(1.9, 0.03, 0.05), LEAF2, 0, 0.05, 0, { outline: false });                        // midrib
    for (const sx of [-1, 1]) part(body, G.cyl(0.04, 0.05, 0.5, 6), VINE, sx * 0.45, 1.38, -1.5, { rot: [-0.3, 0, 0], outline: false });

    // vine-wrapped wheels: small front, bigger rear
    const wheelSpecs = [[0.42, 0.34, -0.86, 1.0, true], [0.42, 0.34, 0.86, 1.0, true],
      [0.5, 0.4, -0.93, -0.9, false], [0.5, 0.4, 0.93, -0.9, false]];
    for (const [r, w, x, z, front] of wheelSpecs) {
      kit.wheel(body, r, w, x, z, front);
      const wh = body.userData.wheels[body.userData.wheels.length - 1];
      const vine = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.045, 5, 16), kit.toon(LEAF2));
      vine.rotation.set(0, Math.PI / 2, 0.5);        // tilted wrap around the tread (axis ~ X)
      vine.rotation.order = 'ZYX';
      wh.spin.add(vine);
    }
    kit.steeringWheel(body, 1.6, 0.68);

    // ---- the chameleon ----
    skin(body, G.cap(0.38, 0.42), 0, 1.5, -0.05);                                                      // torso
    part(body, G.sph(0.3, 12, 8), 0xd8ff8a, 0, 1.45, 0.25, { scale: [0.9, 1.1, 0.5], outline: false }); // pale belly
    for (const sx of [-1, 1]) {
      skin(body, G.cap(0.1, 0.42), sx * 0.27, 1.62, 0.32, { rot: [1.35, 0, -sx * 0.25] });                // arms
      skin(body, G.sph(0.11, 10, 8), sx * 0.2, 1.62, 0.64, { outline: false });                           // grippy hands
    }
    // jester collar: 6 leaves, magenta / orange alternating, drooping outwards
    const collar = new THREE.Group();
    collar.position.set(0, 1.86, 0.05);
    body.add(collar);
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) / 6 * Math.PI * 2;
      const leaf = part(collar, G.sph(1, 10, 6), i % 2 ? MAGENTA : ORANGE, Math.sin(a) * 0.44, 0, Math.cos(a) * 0.44,
        { scale: [0.2, 0.045, 0.4] });
      leaf.rotation.order = 'YXZ';
      leaf.rotation.set(0.35, a, 0);
    }

    // big head
    const head = new THREE.Group();
    head.position.set(0, 2.25, 0.12);
    body.add(head);
    body.userData.head = head;
    skin(head, G.sph(0.52, 18, 14), 0, 0, 0, { scale: [1, 0.92, 1.05] });
    skin(head, G.sph(0.36, 14, 10), 0, -0.12, 0.42, { scale: [1, 0.75, 1] });                          // snout
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 5, 14, Math.PI), kit.toon(INK)); // wide sly grin
    mouth.position.set(0, -0.12, 0.6); mouth.rotation.set(0.35, 0, Math.PI);
    mouth.scale.set(1, 0.55, 1);
    head.add(mouth);
    // crest: a tall curved casque fin with knobbly magenta bumps
    skin(head, G.sph(0.5, 14, 10), 0, 0.36, -0.2, { rot: [-0.45, 0, 0], scale: [0.32, 0.8, 1] }, skin2Mat);
    for (let i = 0; i < 5; i++) {      // knobbly bumps along the crest's ridge
      const a = 0.35 + i * 0.42;
      part(head, G.sph(0.08 - i * 0.008, 8, 6), MAGENTA, 0, 0.36 + Math.sin(a) * 0.43, -0.2 + Math.cos(a) * 0.48, { outline: false });
    }
    // tongue: hidden in the mouth, flicks out on coins
    const tongue = new THREE.Group();
    tongue.position.set(0, -0.16, 0.56);
    head.add(tongue);
    part(tongue, G.cap(0.05, 0.5), MAGENTA, 0, 0, 0.3, { rot: [Math.PI / 2, 0, 0], outline: false });
    part(tongue, G.sph(0.1, 10, 8), 0xff6ac8, 0, 0, 0.62, { outline: false });
    tongue.scale.set(1, 1, 0.05);
    tongue.visible = false;

    // two cone eyes on swivel turrets
    const eyes = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(sx * 0.4, 0.12, 0.12);
      head.add(eye);
      skin(eye, G.sph(0.22, 12, 10), 0, 0, 0);
      skin(eye, G.cyl(0.1, 0.21, 0.3, 12), 0, 0, 0.17, { rot: [Math.PI / 2, 0, 0] });
      part(eye, G.sph(0.09, 10, 8), ORANGE, 0, 0, 0.32, { scale: [1, 1, 0.5], outline: false });     // iris
      part(eye, G.sph(0.05, 8, 6), INK, 0, 0, 0.355, { outline: false });                              // pupil
      part(eye, G.sph(0.02, 6, 4), 0xffffff, 0.025, 0.03, 0.375, { outline: false });                  // sparkle
      eyes.push(eye);
    }

    // tail: base along the log, then a spiral of knobbly links (each link a child of the last)
    // (the spiral stands up beside the spoiler, off to the right so the head stays visible from behind)
    const TAIL0 = [0.85, 1.78, -1.4];
    const tailBase = new THREE.Group();
    tailBase.position.set(0, 1.5, -0.5);
    body.add(tailBase);
    tailBase.lookAt(TAIL0[0], TAIL0[1], TAIL0[2]);   // body is still at the origin while building
    const tailLen = Math.hypot(TAIL0[0], TAIL0[1] - 1.5, TAIL0[2] + 0.5);
    skin(tailBase, G.cap(0.15, tailLen - 0.3), 0, 0, tailLen / 2, { rot: [Math.PI / 2, 0, 0] });
    const links = [];
    let parent = new THREE.Group();
    parent.position.set(TAIL0[0], TAIL0[1], TAIL0[2]);
    body.add(parent);
    const tailRoot = parent;
    const NL = 13;
    for (let i = 0; i < NL; i++) {
      const r = 0.14 * Math.pow(0.93, i);
      const g = new THREE.Group();
      g.position.y = i === 0 ? 0 : 0.23 * Math.pow(0.92, i - 1);
      parent.add(g);
      if (i === NL - 1) part(g, G.sph(r * 1.3, 10, 8), MAGENTA, 0, 0, 0);
      else skin(g, G.sph(r, 10, 8), 0, 0, 0, i % 2 ? { outline: false } : null, i % 2 ? skin2Mat : skinMat);
      links.push(g);
      parent = g;
    }

    // ---- personality ----
    let lastCoins = -1, flickT = 0, idleFlick = 3, wasGhost = false, eyeDart = 0, dartT = 0;
    anim.push((t, dt, k) => {
      k = k || {};
      const fs = Math.min(1, Math.abs(k.fs || 0) / 30);
      const steer = k.steerVis || 0;
      const ghost = (k.ghostT || 0) > 0;

      // skin: slow camouflage drift; rainbow while holding GHOST; see-through rainbow in ghost mode
      if (k.item === 'ghost') {
        skinMat.color.setHSL((t * 0.7) % 1, 0.8, 0.55);
        skin2Mat.color.setHSL((t * 0.7 + 0.5) % 1, 0.8, 0.45);
      } else {
        const h = 0.352 + Math.sin(t * 0.35) * 0.05 + Math.sin(t * 0.13) * 0.03;
        skinMat.color.setHSL(h, 0.73, 0.55);
        skin2Mat.color.setHSL(h - 0.02, 0.75, 0.33);
      }
      if (ghost) ghostMat.color.setHSL((t * 0.9) % 1, 0.95, 0.6);
      // The engine (LK.FX.setGhost) swaps every material to its shared ghost look and restores them after; the
      // skin wears our own rainbow glass instead. Checked every frame (cheap) so it works whichever runs first.
      if (ghost || wasGhost) {
        let changed = false;
        for (const [m, mat] of skinMeshes) {
          const want = ghost ? ghostMat : mat;
          if (m.material !== want) { m.material = want; changed = true; }
        }
        wasGhost = ghost || changed;
      }

      // eyes swivel independently: left one keeps checking the rivals behind, right one darts ahead
      const back = Math.max(0, Math.sin(t * 0.9 + 1.3));
      eyes[0].rotation.y = -0.35 - Math.min(1, back * 1.6) * 2.0 + Math.sin(t * 5.3) * 0.08;
      eyes[0].rotation.x = Math.sin(t * 1.7) * 0.2;
      dartT -= dt;
      if (dartT <= 0) { dartT = 0.5 + ((Math.sin(t * 12.9898) * 43758.5) % 1 + 1) % 1 * 0.9; eyeDart = Math.sin(t * 7.1) * 0.35; }
      eyes[1].rotation.y = LK.damp ? LK.damp(eyes[1].rotation.y, 0.3 + eyeDart + steer * 0.6, 14, dt) : 0.3 + eyeDart;
      eyes[1].rotation.x = -0.1 + Math.sin(t * 2.3) * 0.12;
      head.rotation.z = -steer * 0.12 + Math.sin(t * 1.9) * 0.04;
      head.rotation.y = steer * 0.15;

      // tongue flicks out when a coin is grabbed (and now and then for fun)
      const coins = k.coinsGot || 0;
      if (lastCoins >= 0 && coins > lastCoins) flickT = 0.35;
      lastCoins = coins;
      idleFlick -= dt;
      if (idleFlick <= 0) { idleFlick = 5 + (Math.sin(t) + 1) * 2; if (flickT <= 0) flickT = 0.3; }
      if (flickT > 0) {
        flickT -= dt;
        const p = Math.max(0, flickT) / 0.35;
        tongue.visible = true;
        tongue.scale.z = 0.05 + Math.sin((1 - p) * Math.PI) * 1.6;
      } else if (tongue.visible) { tongue.visible = false; tongue.scale.z = 0.05; }

      // tail curls tight when slow, loosens with speed (and wiggles)
      const curl = 0.62 - fs * 0.3 - ((k.boostT || 0) > 0 ? 0.1 : 0);
      for (let i = 0; i < links.length; i++) links[i].rotation.z = i === 0 ? -1.45 + steer * 0.2 : curl + Math.sin(t * 4 - i * 0.6) * 0.04;
      tailRoot.rotation.x = -fs * 0.3;

      // leaves flutter in the wind
      spoiler.rotation.x = Math.sin(t * 13) * 0.03 * (0.3 + fs);
      spoiler.rotation.z = -steer * 0.08;
      collar.rotation.y = Math.sin(t * 3) * 0.08;
      collar.position.y = 1.86 + Math.sin(t * 9) * 0.015 * fs;
      sprout.rotation.z = Math.sin(t * 8) * 0.3 * (0.2 + fs);
    });
  },
});

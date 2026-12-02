// BRUNO - see CLAUDE.md in this folder for the design notes.
// A big jolly walrus sea captain (captain hat, tusks, bushy whiskers) steering a navy tugboat on wheels:
// wood plank deck, round brass portholes, a tyre fender on the bow, a red-white life ring on the stern,
// a red smokestack puffing smoke and a giant brass foghorn (his MEGA HONK). Style family: nautical.
'use strict';
LK.registerCharacter({
  id: 'bruno', order: 5, name: 'BRUNO', label: 'SEA CAPTAIN',
  tagline: "I don't brake. I drop anchor.",
  color: 0x2a6cff, accent: 0xe0a82e, skin: 0x9a6644, hat: 'cap', hatColor: 0xffffff, extra: 'mustache',
  // Heavyweight: top speed + wins every bump (max weight), but the slowest start in the game.
  stats: { maxSpeed: 32.4, accel: 8.5, handling: 0.9, weight: 1.55 },
  signature: 'honk',
  voice: { pitch: 0.6, horn: 'honk' },
  size: 1.25,
  emoji: '🦭',

  build(body, kit, def) {
    const G = kit.G, part = kit.part;
    const NAVY = 0x2a6cff, COAT = 0x1b2f6e, RED = 0xe8302a, WHITE = 0xffffff, INK = 0x16101a;
    const WOOD = 0xb5793a, WOOD_DARK = 0x7a4a22, BRASS = 0xe0a82e, ROPE = 0xd8b26e, GLASS = 0x9fe8ff;
    const HIDE = 0x9a6644, PAD = 0xdaa47c, TUSK = 0xfff3d6;
    const ud = body.userData;
    const torus = (r, t, rs, ts, arc) => new THREE.TorusGeometry(r, t, rs || 8, ts || 18, arc);

    // ---- the tugboat ----
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.wheel(body, 0.62, 0.55, sx * 1.2, sz * 1.15, sz > 0);
    part(body, G.box(2.0, 0.75, 2.55), NAVY, 0, 1.15, -0.275);                              // hull
    part(body, G.cyl(1.0, 1.0, 0.75, 20), NAVY, 0, 1.15, 1.0, { scale: [1, 1, 0.8] });      // round bow
    // red waterline stripe
    part(body, G.box(2.04, 0.14, 2.59), RED, 0, 0.86, -0.275, { outline: false });
    part(body, G.cyl(1.02, 1.02, 0.14, 20), RED, 0, 0.86, 1.0, { scale: [1, 1, 0.81], outline: false });
    // wood plank deck + bow deck (two browns), plank seams
    part(body, G.box(2.08, 0.12, 2.6), WOOD, 0, 1.56, -0.275);
    part(body, G.cyl(1.04, 1.04, 0.12, 20), WOOD, 0, 1.56, 1.0, { scale: [1, 1, 0.82] });
    for (const x of [-0.4, 0.4]) part(body, G.box(0.05, 0.02, 3.3), WOOD_DARK, x, 1.63, 0.05, { outline: false });
    // stern bulwark (dark plank wall)
    part(body, G.box(2.08, 0.42, 0.14), WOOD_DARK, 0, 1.82, -1.5, { outline: false });
    // tyre fender hanging on the bow
    part(body, torus(0.26, 0.11, 8, 16), 0x1c1c22, 0, 1.05, 1.84);
    // round brass portholes (2 per side)
    for (const sx of [-1, 1]) for (const z of [0.15, -0.45]) {
      part(body, torus(0.14, 0.04, 6, 14), BRASS, sx * 1.01, 1.22, z, { rot: [0, Math.PI / 2, 0], outline: false });
      part(body, G.cyl(0.12, 0.12, 0.03, 12), GLASS, sx * 1.005, 1.22, z, { rot: [0, 0, Math.PI / 2], emissive: 0x1a4a55, outline: false });
    }
    // red-white life ring on the stern (THE thing seen from behind)
    part(body, torus(0.3, 0.09, 8, 20), RED, 0, 1.45, -1.62);
    for (let i = 0; i < 4; i++) {
      part(body, torus(0.302, 0.095, 8, 4, Math.PI / 5), WHITE, 0, 1.45, -1.625, { rot: [0, 0, i * Math.PI / 2 + Math.PI / 4 - Math.PI / 10], outline: false });
    }
    kit.flame(body, 0, 0.85, -1.6, 1.1);
    // coiled rope on the back deck
    part(body, torus(0.2, 0.06, 6, 14), ROPE, -0.2, 1.68, -1.12, { rot: [Math.PI / 2, 0, 0] });
    part(body, torus(0.13, 0.05, 6, 12), ROPE, -0.2, 1.77, -1.12, { rot: [Math.PI / 2, 0, 0], outline: false });

    // red smokestack (right, rear) with white + black bands
    const SX = 0.82, SZ = -1.12;
    part(body, G.cyl(0.25, 0.3, 1.55, 14), RED, SX, 2.4, SZ);
    part(body, G.cyl(0.305, 0.305, 0.16, 14), WHITE, SX, 2.35, SZ, { outline: false, scale: [0.92, 1, 0.92] });
    part(body, G.cyl(0.265, 0.265, 0.24, 14), 0x22222a, SX, 3.07, SZ, { outline: false });
    // smoke puffs, pre-built, cycling up out of the stack
    const puffs = [];
    for (let i = 0; i < 5; i++) {
      const p = part(body, G.sph(0.3, 10, 8), 0xe6e6ee, SX, 3.2, SZ, { outline: false });
      puffs.push({ m: p, u: i / 5 });
    }

    // the giant brass foghorn (left, rear), flaring up and out
    part(body, G.cyl(0.05, 0.05, 0.6, 6), WOOD_DARK, -0.92, 1.9, -1.15, { outline: false });   // post
    const horn = new THREE.Group();
    horn.position.set(-0.92, 2.18, -1.15);
    horn.rotation.z = 0.95;
    body.add(horn);
    part(horn, G.cyl(0.09, 0.09, 0.5, 10), BRASS, 0, 0.22, 0);                                  // tube
    const bellG = new THREE.Group();
    bellG.position.y = 0.45;
    horn.add(bellG);
    part(bellG, G.cyl(0.42, 0.09, 0.6, 16), BRASS, 0, 0.3, 0, { emissive: 0x2a1a00 });          // bell
    part(bellG, G.cyl(0.35, 0.35, 0.03, 16), 0x4a2e06, 0, 0.61, 0, { outline: false });         // dark mouth

    // ship's wheel on a wooden post (turns with the steering)
    part(body, G.cyl(0.06, 0.08, 0.6, 6), WOOD_DARK, 0, 1.9, 0.82, { outline: false });
    const helm = new THREE.Group();
    helm.position.set(0, 2.2, 0.85);
    helm.rotation.x = -0.35;
    body.add(helm);
    part(helm, torus(0.3, 0.045, 6, 18), WOOD, 0, 0, 0);
    part(helm, G.box(0.9, 0.06, 0.06), WOOD_DARK, 0, 0, 0, { outline: false });
    part(helm, G.box(0.06, 0.9, 0.06), WOOD_DARK, 0, 0, 0, { outline: false });
    part(helm, G.sph(0.08, 8, 6), BRASS, 0, 0, 0.03, { outline: false });

    // ---- BRUNO the walrus ----
    const wal = new THREE.Group();
    wal.position.set(0, 1.6, -0.3);
    wal.scale.setScalar(1.1);
    body.add(wal);
    part(wal, G.cap(0.5, 0.35), COAT, 0, 0.55, 0, { scale: [1.3, 1, 1.1] });                  // captain's coat
    const belly = new THREE.Group();
    belly.position.set(0, 0.42, 0.38);
    wal.add(belly);
    part(belly, G.sph(0.42), HIDE, 0, 0, 0, { scale: [1.1, 1.05, 0.7] });                     // big round belly
    for (const sx of [-1, 1]) {
      part(wal, G.sph(0.06, 8, 6), BRASS, sx * 0.48, 0.72, 0.4, { outline: false });         // brass buttons
      part(wal, G.cap(0.15, 0.4), COAT, sx * 0.55, 0.85, 0.3, { rot: [1.1, 0, sx * 0.35] });  // arms
      part(wal, G.sph(0.17), HIDE, sx * 0.3, 0.72, 0.68, { scale: [1, 0.7, 1.2] });           // flippers on the wheel
    }
    const head = new THREE.Group();
    head.position.set(0, 1.32, 0.05);
    wal.add(head);
    part(head, G.sph(0.6, 18, 14), HIDE, 0, 0, 0, { scale: [1.3, 0.95, 1.05] });              // big wide head
    for (const sx of [-1, 1]) part(head, G.sph(0.16, 10, 8), 0xff9a8a, sx * 0.56, -0.12, 0.4, { scale: [1, 0.7, 0.5], outline: false }); // rosy cheeks
    // whisker pads + bristles + tusks (wiggle together)
    const stache = new THREE.Group();
    stache.position.set(0, -0.15, 0.55);
    head.add(stache);
    for (const sx of [-1, 1]) {
      part(stache, G.sph(0.25), PAD, sx * 0.2, 0, 0, { scale: [1, 0.85, 0.8] });
      for (const dy of [0.04, -0.08]) {
        part(stache, G.cyl(0.018, 0.018, 0.62, 4), INK, sx * 0.64, dy, 0.02, { rot: [0, 0, Math.PI / 2 - sx * dy * 2.5], outline: false });
      }
      part(stache, G.cyl(0.08, 0.018, 0.62, 8), TUSK, sx * 0.14, -0.42, 0.06, { rot: [0.12, 0, -sx * 0.06] });
    }
    part(head, G.sph(0.1), 0x3a2216, 0, 0.06, 0.72, { scale: [1.4, 0.9, 1] });                // nose
    // big eyes + bushy white brows
    for (const sx of [-1, 1]) {
      part(head, G.sph(0.17), WHITE, sx * 0.3, 0.22, 0.5, { scale: [1, 1.2, 0.7] });
      part(head, G.sph(0.08, 10, 8), INK, sx * 0.28, 0.2, 0.61, { outline: false });
      part(head, G.sph(0.03, 6, 4), WHITE, sx * 0.25, 0.25, 0.68, { outline: false });
      part(head, G.box(0.32, 0.09, 0.1), 0xf2efe6, sx * 0.31, 0.45, 0.5, { rot: [0, 0, sx * 0.22], outline: false });
    }
    // captain's hat (lifts off when he gets hit)
    const hat = new THREE.Group();
    hat.position.set(0, 0.5, -0.02);
    head.add(hat);
    part(hat, G.cyl(0.5, 0.5, 0.18, 18), COAT, 0, 0.02, 0, { scale: [1.12, 1, 1.05] });       // band
    part(hat, G.cyl(0.64, 0.52, 0.2, 18), WHITE, 0, 0.2, -0.02, { scale: [1.1, 1, 1.08] });   // white top
    part(hat, G.box(0.72, 0.05, 0.3), 0x14141c, 0, -0.04, 0.55, { rot: [0.25, 0, 0] });       // visor
    part(hat, G.sph(0.09, 8, 6), BRASS, 0, 0.05, 0.6, { scale: [1.3, 1, 0.5], outline: false }); // badge
    ud.head = head;

    // ---- personality ----
    let phase = 0, jig = 0, lastLand = 0, lastBump = 0, hatLift = 0;
    ud.anim.push(function (t, dt, k) {
      k = k || {};
      const sp = Math.min(1, Math.abs(k.fs || 0) / 30);
      phase += dt * (3 + sp * 10);
      // smoke: puffs rise out of the stack, faster (and blown back further) with speed
      const rate = 0.5 + sp * 2.4 + (k.boostT > 0 ? 1.5 : 0);
      for (const p of puffs) {
        p.u += dt * rate;
        if (p.u >= 1) p.u -= 1;
        const u = p.u;
        p.m.position.set(SX + 0.12 * u, 3.15 + u * 1.3, SZ - u * (0.2 + sp * 1.8));
        const s = (0.35 + 0.75 * u) * Math.sin(Math.PI * u);
        p.m.scale.set(s, s, s);
      }
      // foghorn: pulses eagerly while a MEGA HONK is held, inflates + shakes right after honking
      const it = k.item, honkReady = it && (it === 'honk' || it.id === 'honk');
      let bs = 1, shake = 0;
      if (k.honkT > 0) { bs = 1.45 + 0.12 * Math.sin(t * 40); shake = 0.12; }
      else if (honkReady) { bs = 1.08 + 0.14 * Math.abs(Math.sin(t * 7)); shake = 0.04; }
      bellG.scale.set(bs, 1 + (bs - 1) * 0.5, bs);
      horn.rotation.z = 0.95 + Math.sin(t * 33) * shake + Math.sin(phase * 0.9) * 0.04 * sp;
      // whiskers wiggle (more at speed)
      stache.rotation.z = Math.sin(phase * 1.7) * 0.07 * (0.3 + sp);
      stache.scale.y = 1 + 0.06 * Math.sin(phase * 2.3);
      // belly jiggles on bumps and landings
      if ((k.landT || 0) > lastLand + 0.01 || (k.bumpT || 0) > lastBump + 0.01) jig = 1;
      lastLand = k.landT || 0; lastBump = k.bumpT || 0;
      jig *= Math.exp(-dt * 4);
      const j = 0.2 * jig * Math.sin(t * 28);
      belly.scale.set(1 - j * 0.5, 1 + j, 1 - j * 0.5);
      // hat pops up and spins when he gets hit
      const hit = (k.spinT || 0) > 0 || (k.flipT || 0) > 0;
      hatLift += ((hit ? 0.45 : 0) - hatLift) * Math.min(1, dt * (hit ? 14 : 6));
      hat.position.y = 0.5 + hatLift;
      hat.rotation.y = hit ? hat.rotation.y + dt * 12 : hat.rotation.y * Math.max(0, 1 - dt * 8);
      hat.rotation.z = hatLift * 0.4 * Math.sin(t * 9);
      // the ship's wheel turns with the steering
      helm.rotation.z = -(k.steerVis || 0) * 1.6;
    });
  },
});

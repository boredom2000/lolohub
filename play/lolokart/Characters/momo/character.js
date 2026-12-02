// MOMO - the raccoon coin thief in a dented, patched-up trash can on wheels. Style: junkyard scrap
// (mismatched boxes, patches, bolts, dents, crooked angles). See CLAUDE.md in this folder for the design notes.
'use strict';
LK.registerCharacter({
  id: 'momo', order: 2, name: 'MOMO', label: 'COIN THIEF',
  tagline: "It's not stealing if it was on the road.",
  color: 0x8a5cff, accent: 0xffd21a, skin: 0x9a9aa8, hat: 'none', hatColor: 0x8a5cff, extra: 'none',
  // Strength: quick off the line (accel). Weakness: light (gets shoved around in bumps), a hair lower top speed.
  stats: { maxSpeed: 29.6, accel: 20, handling: 1.02, weight: 0.8 },
  signature: 'magnet',
  size: 1,
  voice: { pitch: 1.25, horn: 'squeak' },
  emoji: '🦝',
  build(body, kit, def) {
    const G = kit.G, P = kit.part;
    const CAN = 0x8a5cff, CAN_DK = 0x5a38b8, INSIDE = 0x1e1436;
    const RUST = 0xc8643a, STEEL = 0xa4aab4, MUSTARD = 0xd6b04a, BOLT = 0x6e7280, WOOD = 0x9a6a3a;
    const FUR = 0x80808f, FUR_LT = 0xdcdce4, FUR_DK = 0x55556a, WHITE = 0xf6f6f0, INK = 0x151520;
    const GOLD = 0xffd21a, SACK = 0xb88a52, SACK_DK = 0x7a5630;
    const NO = { outline: false };

    // ---- the trash can: a slightly crooked oval bin, dented and patched ----
    const can = new THREE.Group();
    can.rotation.set(0.03, 0.04, -0.05); // nothing in a junkyard sits straight
    body.add(can);
    P(can, G.cyl(0.98, 0.84, 0.92, 11), CAN, 0, 0.8, 0, { scale: [0.94, 1, 1.36] });
    P(can, G.cyl(1.04, 1.04, 0.14, 11), CAN_DK, 0, 1.27, 0, { scale: [0.94, 1, 1.36], rot: [0.04, 0, 0.03] }); // bent rim
    P(can, G.cyl(0.9, 0.9, 0.02, 11), INSIDE, 0, 1.34, 0, { scale: [0.94, 1, 1.36], outline: false });
    for (const y of [0.55, 0.95]) {
      const r = 0.92 - (1.25 - y) * 0.12;
      P(can, G.cyl(r, r, 0.06, 11), CAN_DK, 0, y, 0, { scale: [0.95, 1, 1.37], outline: false }); // ribs
    }
    // corrugation grooves (only on one side, the other side got flattened)
    for (const z of [-0.55, 0.05, 0.6]) P(can, G.box(0.05, 0.7, 0.12), CAN_DK, 0.87, 0.8, z, { rot: [0, 0, 0.12], outline: false });
    // a big dent in the front-left: a squashed darker bulge
    P(can, G.sph(0.32, 10, 8), CAN_DK, -0.5, 0.82, 0.98, { scale: [1.1, 0.8, 0.35], rot: [0, -0.6, 0.3], outline: false });
    // mismatched patches, bolted on crooked
    P(can, G.box(0.06, 0.42, 0.55), RUST, -0.88, 0.78, -0.35, { rot: [0.25, 0, 0.12] });
    P(can, G.box(0.36, 0.32, 0.06), STEEL, 0.35, 0.9, 1.18, { rot: [0.1, 0.35, -0.22] });
    P(can, G.box(0.05, 0.3, 0.3), MUSTARD, 0.86, 0.62, -0.95, { rot: [-0.3, 0.1, 0.1] });
    for (const [bx, by, bz] of [[-0.92, 0.95, -0.15], [-0.9, 0.6, -0.58], [0.48, 1.03, 1.18], [0.22, 0.77, 1.2]]) {
      P(can, G.sph(0.045, 6, 4), BOLT, bx, by, bz, NO);
    }
    // front bumper: a crooked wooden plank nailed on
    P(can, G.box(1.6, 0.18, 0.22), WOOD, 0.05, 0.42, 1.4, { rot: [0, 0.08, 0.1] });

    // ---- the lid: hinged behind the seat, MOMO leans on it (seat back + spoiler), askew ----
    const lid = new THREE.Group();
    lid.position.set(0.05, 1.3, -0.72);
    body.add(lid);
    P(lid, G.cyl(0.56, 0.56, 0.08, 11), CAN, 0, 0.42, -0.22, { rot: [1.05, 0, 0.14] });
    P(lid, G.box(0.34, 0.09, 0.09), CAN_DK, 0.04, 0.56, -0.36, { rot: [1.05, 0, 0.14] }); // handle
    P(lid, G.box(0.26, 0.22, 0.04), STEEL, -0.2, 0.3, -0.1, { rot: [-0.3, 0, 0.4], outline: false }); // patch
    P(lid, G.sph(0.045, 6, 4), BOLT, -0.1, 0.38, -0.08, NO);

    // ---- wheels: four mismatched ones from four different junk piles ----
    kit.wheel(body, 0.34, 0.3, -0.92, 1.0, true);
    kit.wheel(body, 0.38, 0.36, 0.93, 1.02, true);
    kit.wheel(body, 0.47, 0.44, -0.99, -0.92, false);
    kit.wheel(body, 0.43, 0.4, 0.97, -0.95, false);

    // bent stovepipe exhaust (back-left) + flame
    P(body, G.cyl(0.12, 0.14, 0.5, 8), STEEL, -0.62, 0.72, -1.36, { rot: [0, 0, 0.15] });
    P(body, G.cyl(0.12, 0.12, 0.34, 8), RUST, -0.66, 0.98, -1.5, { rot: [Math.PI / 2 - 0.3, 0, 0] });
    kit.flame(body, -0.66, 1.03, -1.64, 0.7);

    kit.steeringWheel(body, 1.55, 0.72);

    // ---- the loot sack: back-left over the rim, grows with every coin ----
    const sack = new THREE.Group();
    sack.position.set(-0.46, 1.3, -1.12);
    sack.rotation.z = 0.18;
    body.add(sack);
    const sackIn = new THREE.Group(); // scaled by the anim (origin = bottom of the sack)
    sack.add(sackIn);
    P(sackIn, G.sph(0.5, 12, 9), SACK, 0, 0.4, 0, { scale: [1, 0.88, 0.95] });
    P(sackIn, G.box(0.26, 0.22, 0.05), SACK_DK, 0.2, 0.34, -0.44, { rot: [0.2, 0.3, 0.3], outline: false }); // patch
    P(sackIn, G.cyl(0.1, 0.17, 0.16, 8), SACK_DK, 0, 0.84, 0, { rot: [0.1, 0, -0.1] }); // tied neck
    const coins = [];
    for (const [cx, cy, cz, rz] of [[0.1, 0.99, 0.06, 0.5], [-0.12, 0.95, -0.06, -0.4], [0.02, 1.07, -0.02, 0.1]]) {
      coins.push(P(sackIn, G.cyl(0.12, 0.12, 0.04, 12), GOLD, cx, cy, cz, { rot: [Math.PI / 2, 0, rz], emissive: 0x554000, outline: false }));
    }
    P(body, G.box(0.06, 0.06, 0.9), SACK_DK, -0.3, 1.36, -0.95, { rot: [0, 0.4, 0], outline: false }); // rope strap

    // ---- MOMO the raccoon, wedged in the can ----
    const drv = new THREE.Group();
    drv.position.set(0, 1.0, -0.12);
    drv.rotation.z = 0.04;
    body.add(drv);
    P(drv, G.sph(0.5, 14, 10), FUR, 0, 0.42, 0, { scale: [1.08, 0.95, 0.92] }); // chubby body
    P(drv, G.sph(0.34, 12, 8), FUR_LT, 0, 0.4, 0.22, { scale: [1, 1, 0.7], outline: false }); // belly
    const arms = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group(); // shoulder pivot
      arm.position.set(sx * 0.38, 0.6, 0.18);
      drv.add(arm);
      P(arm, G.cap(0.11, 0.36), FUR, 0, 0, 0.25, { rot: [Math.PI / 2, 0, 0] });
      P(arm, G.sph(0.12, 8, 6), INK, 0, 0, 0.55, NO); // black little thief hands
      arms.push(arm);
    }

    const head = new THREE.Group();
    head.position.set(0, 1.2, 0.05);
    drv.add(head);
    P(head, G.sph(0.58, 16, 12), FUR, 0, 0, 0, { scale: [1.15, 0.95, 1] });
    for (const sx of [-1, 1]) P(head, G.sph(0.24, 10, 8), WHITE, sx * 0.5, -0.14, 0.12, { scale: [1, 0.8, 1], rot: [0, 0, sx * 0.6], outline: false }); // cheek fluff
    // the bandit mask
    P(head, G.sph(0.52, 16, 8), INK, 0, 0.06, 0.18, { scale: [1.24, 0.4, 0.86], outline: false });
    const pupils = [];
    for (const sx of [-1, 1]) {
      P(head, G.sph(0.18, 12, 10), WHITE, sx * 0.22, 0.08, 0.5, { scale: [1, 1.2, 0.6] });
      const pg = new THREE.Group(); // pupil + glint, slides around for the darting eyes
      pg.position.set(sx * 0.2, 0.06, 0.6);
      head.add(pg);
      P(pg, G.sph(0.085, 8, 6), INK, 0, 0, 0, NO);
      P(pg, G.sph(0.03, 5, 4), WHITE, -0.03, 0.04, 0.06, NO);
      pupils.push(pg);
      // heavy sneaky lids (grey, half over the eye)
      P(head, G.sph(0.19, 10, 6, ), FUR, sx * 0.22, 0.2, 0.5, { scale: [1.05, 0.45, 0.66], rot: [0, 0, sx * 0.18], outline: false });
    }
    P(head, G.sph(0.21, 10, 8), WHITE, 0, -0.22, 0.52, { scale: [1.15, 0.8, 1.1] }); // snout
    P(head, G.sph(0.085, 8, 6), INK, 0, -0.14, 0.73, NO); // nose
    P(head, G.box(0.2, 0.04, 0.04), INK, 0.05, -0.34, 0.66, { rot: [0, 0, 0.25], outline: false }); // sly crooked grin
    P(head, G.box(0.08, 0.09, 0.04), WHITE, 0.08, -0.38, 0.66, NO); // one buck tooth
    const ears = [];
    for (const sx of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(sx * 0.4, 0.44, -0.05);
      head.add(ear);
      P(ear, G.sph(0.19, 10, 6), FUR_DK, 0, 0.08, 0, { scale: [1, 1.15, 0.5], rot: [0, 0, -sx * 0.35] });
      P(ear, G.sph(0.1, 8, 5), WHITE, 0, 0.09, 0.06, { scale: [1, 1.15, 0.4], outline: false });
      ears.push(ear);
    }
    // a bent bottle-cap stuck on one ear like a trophy
    P(ears[0], G.cyl(0.08, 0.08, 0.03, 8), GOLD, 0.02, 0.16, 0.1, { rot: [1.3, 0, 0.4], emissive: 0x332600, outline: false });
    body.userData.head = head;

    // ---- the big ringed bushy tail, curling up out of the back-right ----
    const tail = new THREE.Group();
    tail.position.set(0.5, 1.35, -1.12);
    tail.rotation.x = 0.45; // starts up-and-back
    body.add(tail);
    const segs = [];
    let parent = tail;
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.position.set(0, 0, i ? -0.25 : 0);
      g.rotation.x = 0.2;
      parent.add(g);
      const r = [0.2, 0.24, 0.26, 0.25, 0.22, 0.17][i];
      P(g, G.sph(r, 10, 8), i % 2 ? FUR_LT : INK, 0, 0, -0.12, { scale: [1, 1, 1.35] });
      segs.push(g);
      parent = g;
    }

    // ---- personality ----
    let sackS = 0.9, lastCoins = 0, gulp = 0, rub = 0, px = 0, py = 0;
    body.userData.anim.push((t, dt, k) => {
      dt = Math.min(dt || 0.016, 0.1);
      const fs = k ? Math.abs(k.fs || 0) : 0;
      const steer = k ? (k.steerVis || 0) : 0;
      const sp = Math.min(1, fs / 30);
      const nCoins = k ? (k.coins || 0) : 3;

      // loot sack grows with the coins held (0..10), gulps on each new coin, wobbles when the magnet is on
      if (nCoins > lastCoins) gulp = 1;
      lastCoins = nCoins;
      gulp = Math.max(0, gulp - dt * 3);
      sackS += ((0.85 + nCoins * 0.065) - sackS) * Math.min(1, dt * 5);
      const g = Math.sin(gulp * Math.PI * 3) * gulp * 0.18;
      const mag = k && k.magnetT > 0 ? Math.sin(t * 30) * 0.05 : 0;
      sackIn.scale.set(sackS * (1 - g * 0.5 + mag), sackS * (1 + g), sackS * (1 - g * 0.5 - mag));
      sack.rotation.z = 0.18 + steer * 0.25 + Math.sin(t * 6) * 0.04 * (0.3 + sp);
      for (let i = 0; i < coins.length; i++) {
        coins[i].visible = nCoins > i * 3;
        coins[i].rotation.y = t * 3 + i * 2;
      }

      // sneaky eyes dart around (new random target ~1.6 times a second), pulled toward the turn
      const ph = Math.floor(t * 1.6);
      const r1 = Math.sin(ph * 12.9898) * 43758.5453, r2 = Math.sin(ph * 78.233) * 12543.123;
      const tx = (r1 - Math.floor(r1) - 0.5) * 0.12 + steer * 0.05;
      const ty = (r2 - Math.floor(r2) - 0.5) * 0.05;
      const f = Math.min(1, dt * 22);
      px += (tx - px) * f; py += (ty - py) * f;
      for (let i = 0; i < 2; i++) pupils[i].position.set((i ? 0.2 : -0.2) + px, 0.06 + py, 0.6);

      // the ringed tail swishes faster and wider with speed, swings out of turns
      const w = Math.sin(t * (2.5 + sp * 8)) * (0.12 + sp * 0.16) - steer * 0.3;
      tail.rotation.y = w;
      for (let i = 0; i < segs.length; i++) {
        segs[i].rotation.y = w * 0.5 + Math.sin(t * 4 - i * 0.7) * 0.05;
        segs[i].rotation.x = 0.28 - sp * 0.12 + Math.sin(t * 3 + i) * 0.03;
      }

      // the lid rattles in the wind at speed
      const rat = sp * sp;
      lid.rotation.x = 0.05 + sp * 0.2 + Math.sin(t * 41) * rat * 0.07;
      lid.rotation.z = Math.sin(t * 29 + 1) * rat * 0.05;

      // rubs his little hands together while holding an item ("hehehe")
      const holding = k && k.item && !(k.itemRoll > 0) ? 1 : 0;
      rub += (holding - rub) * Math.min(1, dt * 6);
      const wig = Math.sin(t * 16) * 0.14 * rub;
      arms[0].rotation.set(0.3 - 0.45 * rub + wig * 0.5, 0.5 * rub + wig, 0);
      arms[1].rotation.set(0.3 - 0.45 * rub - wig * 0.5, -0.5 * rub + wig, 0);
      drv.position.y = 1.0 + Math.abs(Math.sin(t * 8)) * 0.03 * rub; // giggle bounce

      // ears twitch now and then
      const tw = Math.sin(t * 1.7) > 0.97 ? 0.4 : 0;
      ears[0].rotation.z = 0.15 + tw;
      ears[1].rotation.z = -0.15 - tw * 0.5;
    });
  },
});

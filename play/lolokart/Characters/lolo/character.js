// LOLO - the corgi pup, a plush toy in a sporty dog-bed roadster with a bone bumper. See CLAUDE.md in this folder.
// Style family (only Lolo's): plush toy. Fat spheres and capsules, no sharp edges, felt colours, stitched seams.
'use strict';
LK.registerCharacter({
  id: 'lolo', order: 1, name: 'LOLO', label: 'GOOD BOY',
  tagline: 'Fetch? I deliver it at 100 km/h. Boing!',
  color: 0xff8a2a, accent: 0x2f9bff,
  stats: { maxSpeed: 29.8, accel: 16, handling: 1.1, weight: 1 },
  signature: 'boing',
  size: 1,
  voice: { pitch: 1.3, horn: 'toot' },
  emoji: '\u{1F436}',
  build(body, kit, def) {
    const G = kit.G, P = kit.part, PI = Math.PI;
    const FUR = def.color, BLUE = def.accent, CREAM = 0xfff0d8, SEAM = 0xa8480c, SEAM_B = 0x1a5cb0;
    const BONE = 0xfff6e6, INK = 0x1a1220, PINK = 0xff8fa8, CUSHION = 0xffd76a;
    const NO = { outline: false };
    // half ring for a stitched seam (arc PI), lying in the YZ plane over the back of a ball
    const seamArc = (r) => new THREE.TorusGeometry(r, 0.018, 4, 18, PI);

    // --- kart: plush dog-bed roadster ---
    P(body, G.sph(1, 20, 12), BLUE, 0, 0.56, -0.05, { scale: [0.86, 0.32, 1.32] });            // bed base
    // fat rim cushion (torus laid flat, stretched long) + stitch on top
    P(body, new THREE.TorusGeometry(0.72, 0.26, 10, 26), BLUE, 0, 0.82, -0.1, { rot: [PI / 2, 0, 0], scale: [1.05, 1.55, 1] });
    P(body, new THREE.TorusGeometry(0.72, 0.022, 4, 40), SEAM_B, 0, 1.075, -0.1, { rot: [PI / 2, 0, 0], scale: [1.05, 1.55, 1], outline: false });
    P(body, G.sph(0.75, 16, 8), CUSHION, 0, 0.84, -0.1, { scale: [1, 0.18, 1.5], outline: false });  // soft yellow pillow inside
    // bone bumper at the front
    P(body, G.cap(0.12, 1.45), BONE, 0, 0.42, 1.62, { rot: [0, 0, PI / 2] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(body, G.sph(0.17, 12, 10), BONE, sx * 0.86, 0.42, 1.62 + sz * 0.12);
    // little bone on the back too (chew-toy rear bumper)
    P(body, G.cap(0.09, 0.8), BONE, 0, 0.5, -1.75, { rot: [0, 0, PI / 2] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(body, G.sph(0.12, 10, 8), BONE, sx * 0.52, 0.5, -1.75 + sz * 0.09);
    // squeaky-toy exhaust pipes (round capsules) with the boost flames
    for (const sx of [-1, 1]) {
      P(body, G.cap(0.11, 0.3), 0xffd21a, sx * 0.62, 0.62, -1.55, { rot: [PI / 2 + 0.25, 0, 0] });
      kit.flame(body, sx * 0.62, 0.58, -1.75, 0.6);
    }
    // wheels: chunky, rears fatter, each with a cream felt paw-pad hub
    for (const sx of [-1, 1]) {
      kit.wheel(body, 0.36, 0.34, sx * 0.92, 1.0, true);
      kit.wheel(body, 0.44, 0.44, sx * 0.98, -0.95, false);
    }
    body.userData.wheels.forEach((w) => {
      const sx = w.pivot.position.x > 0 ? 1 : -1;
      P(w.spin, G.sph(w.r * 0.5, 10, 8), CREAM, sx * (w.front ? 0.17 : 0.22), 0, 0, { scale: [0.35, 1, 1], outline: false });
    });
    kit.steeringWheel(body, 1.2, 0.62);

    // --- the corgi pup ---
    const g = new THREE.Group();
    g.position.set(0, 0.78, -0.25);
    body.add(g);
    P(g, G.cap(0.36, 0.3), FUR, 0, 0.42, 0.05, { rot: [0.2, 0, 0] });                        // torso
    P(g, G.sph(0.3, 14, 10), CREAM, 0, 0.48, 0.3, { scale: [0.95, 1.2, 0.6], outline: false }); // fluffy chest
    // the famous fluffy butt (seen from behind): big orange bum, two cream fluff cheeks, a seam down the middle
    P(g, G.sph(0.48, 16, 12), FUR, 0, 0.36, -0.55, { scale: [1.12, 0.9, 1] });
    for (const sx of [-1, 1]) P(g, G.sph(0.27, 14, 10), CREAM, sx * 0.2, 0.42, -0.92, { scale: [1, 1, 0.75] });
    P(g, seamArc(0.27), SEAM, 0, 0.42, -0.94, { rot: [0, PI / 2, -PI / 2], scale: [1, 1, 0.75], outline: false });
    for (const sx of [-1, 1]) P(g, G.sph(0.2, 12, 10), FUR, sx * 0.43, 0.12, -0.25, { scale: [0.8, 1, 1.25] }); // hind legs
    // stub tail on a wagging pivot
    const tail = new THREE.Group();
    tail.position.set(0, 0.74, -0.98);
    g.add(tail);
    P(tail, G.sph(0.14, 12, 10), FUR, 0, 0.05, -0.06);
    P(tail, G.sph(0.09, 10, 8), CREAM, 0, 0.12, -0.12, NO);
    // short front legs reaching to the wheel, cream paws
    for (const sx of [-1, 1]) {
      P(g, G.cap(0.1, 0.34), FUR, sx * 0.24, 0.6, 0.42, { rot: [1.75, 0, sx * 0.2] });
      P(g, G.sph(0.12, 10, 8), CREAM, sx * 0.19, 0.58, 0.76);
    }
    // felt collar with a gold tag
    P(g, new THREE.TorusGeometry(0.3, 0.07, 6, 18), BLUE, 0, 0.78, 0.07, { rot: [PI / 2 - 0.15, 0, 0] });
    P(g, G.sph(0.08, 10, 8), 0xffc61a, 0, 0.7, 0.4, { scale: [1, 1, 0.5], emissive: 0x332200 });

    // big head
    const head = new THREE.Group();
    head.position.set(0, 1.2, 0.1);
    g.add(head);
    P(head, G.sph(0.5, 18, 14), FUR, 0, 0, 0, { scale: [1.06, 0.95, 1] });
    P(head, seamArc(0.505), SEAM, 0, 0, 0, { rot: [0, PI / 2, -PI / 2], scale: [1, 0.95, 1], outline: false }); // seam over the back
    P(head, G.sph(0.18, 12, 10), CREAM, 0, 0.18, 0.4, { scale: [0.55, 1.4, 0.5], outline: false });  // white blaze
    P(head, G.sph(0.28, 16, 12), CREAM, 0, -0.17, 0.33, { scale: [1.2, 0.8, 1] });              // muzzle
    P(head, G.sph(0.1, 12, 10), INK, 0, -0.06, 0.6, { scale: [1.2, 0.85, 0.9] });                // button nose
    P(head, G.sph(0.03, 6, 4), 0xffffff, 0.03, -0.03, 0.68, { emissive: 0x666666, outline: false });
    P(head, G.box(0.03, 0.12, 0.02), SEAM, 0, -0.17, 0.6, NO);                                    // stitched mouth line
    const tongue = new THREE.Group();
    tongue.position.set(0.06, -0.3, 0.5);
    head.add(tongue);
    P(tongue, G.cap(0.07, 0.12), PINK, 0, -0.08, 0, { scale: [1.3, 1, 0.5] });                    // happy tongue
    for (const sx of [-1, 1]) {
      P(head, G.sph(0.15, 14, 10), 0xffffff, sx * 0.21, 0.1, 0.4, { scale: [1, 1.25, 0.6] });     // big eyes
      P(head, G.sph(0.085, 10, 8), INK, sx * 0.2, 0.09, 0.49, NO);
      P(head, G.sph(0.03, 6, 4), 0xffffff, sx * 0.2 + 0.035, 0.13, 0.565, { emissive: 0x666666, outline: false });
      P(head, G.sph(0.07, 10, 6), PINK, sx * 0.34, -0.12, 0.34, { scale: [1, 0.6, 0.4], outline: false }); // blush
    }
    // huge upright ears on pivots (flop back with speed)
    const ears = [];
    for (const sx of [-1, 1]) {
      const e = new THREE.Group();
      e.position.set(sx * 0.27, 0.3, -0.05);
      e.rotation.z = -sx * 0.42;
      head.add(e);
      // wide soft base + rounder tip = a plush corgi ear (not a bunny's)
      P(e, G.sph(0.31, 14, 12), FUR, 0, 0.22, 0, { scale: [1.15, 1.15, 0.42] });
      P(e, G.sph(0.19, 12, 10), FUR, 0, 0.58, 0, { scale: [1, 1.25, 0.42] });
      P(e, G.sph(0.2, 12, 10), PINK, 0, 0.34, 0.08, { scale: [0.9, 1.6, 0.3], outline: false });
      ears.push({ e, sx });
    }
    body.userData.head = head;

    // --- personality ---
    let lastCoins = 0, happyT = 0, wag = 0;
    body.userData.anim.push((t, dt, kart) => {
      const sp = Math.min(1, Math.abs(kart.fs || 0) / 28);
      const boosting = (kart.boostT || 0) > 0;
      const steer = kart.steerVis || 0;
      const coins = kart.coins || 0;
      if (coins > lastCoins) happyT = 1.4;                 // coin = happy wag burst
      lastCoins = coins;
      happyT = Math.max(0, happyT - dt);
      const excited = happyT > 0 || !!kart.item || (kart.itemRoll || 0) > 0;
      // tail: lazy wag, frantic when excited
      wag += dt * (excited ? 26 : 7 + sp * 5);
      tail.rotation.y = Math.sin(wag) * (excited ? 0.75 : 0.35);
      tail.rotation.z = Math.sin(wag) * (excited ? 0.35 : 0.12);
      // ears: upright when slow, flop back in the wind at speed, flutter when boosting
      for (const o of ears) {
        const flut = Math.sin(t * (boosting ? 30 : 14) + o.sx) * (0.05 + 0.12 * sp + (boosting ? 0.15 : 0));
        o.e.rotation.x = -sp * 1.05 - (boosting ? 0.3 : 0) + flut;
        o.e.rotation.z = -o.sx * (0.42 + sp * 0.12);
      }
      // head tilts into turns (engine turns head.rotation.y)
      head.rotation.z = LK.damp ? LK.damp(head.rotation.z, -steer * 0.32, 8, dt) : -steer * 0.32;
      tongue.rotation.x = -0.2 - sp * 0.7 + Math.sin(t * 18) * 0.15 * sp;
      // happy bounce + squash while boosting, small hop on coins
      const hop = boosting ? Math.abs(Math.sin(t * 14)) * 0.14 : (happyT > 0.9 ? Math.abs(Math.sin(t * 16)) * 0.06 : Math.abs(Math.sin(t * 7)) * 0.025 * sp);
      g.position.y = 0.78 + hop;
      const sq = boosting ? 1 + Math.sin(t * 28) * 0.05 : 1;
      g.scale.set(2 - sq, sq, 2 - sq);
      g.rotation.z = -steer * 0.1;
    });
  },
});

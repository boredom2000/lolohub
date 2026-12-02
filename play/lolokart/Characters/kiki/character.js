// KIKI-8 - see CLAUDE.md in this folder for the design notes.
// A tiny floating orb drone (glossy white, neon cyan lines, screen face) over a 3-wheel hover pod.
// Style: sleek sci-fi. Smooth spheres and discs, emissive neon rings, no rivets, symmetric.
'use strict';
LK.registerCharacter({
  id: 'kiki', order: 4, name: 'KIKI-8', label: 'POCKET DRONE',
  tagline: 'Ninety-nine percent battery. One percent brakes.',
  color: 0x19f7ff, accent: 0xff3cd2,
  stats: { maxSpeed: 28.6, accel: 25, handling: 1.22, weight: 0.7 },
  signature: 'zap',
  size: 1,
  voice: { pitch: 1.5, horn: 'beep-boop' },
  emoji: '🤖',

  build(body, kit, def) {
    const G = kit.G, part = kit.part;
    const CYAN = def.color, MAG = def.accent, SCREEN = 0x070b1a;
    // Own materials (never touch the shared toon cache): glossy white shell + unlit neon.
    const white = new THREE.MeshPhongMaterial({ color: 0xf4f8ff, shininess: 120, specular: 0x88ccff });
    const neon = new THREE.MeshBasicMaterial({ color: CYAN });
    const neonMag = new THREE.MeshBasicMaterial({ color: MAG });
    const eyeMat = new THREE.MeshBasicMaterial({ color: CYAN });
    const xMat = new THREE.MeshBasicMaterial({ color: 0xff3c6a });
    const boostMat = new THREE.MeshBasicMaterial({ color: 0xc8ffff });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xf4ff9a });
    const glowMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    const discMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const add = (parent, geo, mat, x, y, z, rot, scale) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
      if (scale) m.scale.set(scale[0], scale[1], scale[2]);
      parent.add(m);
      return m;
    };
    const W = (parent, geo, x, y, z, o) => part(parent, geo, 0, x, y, z, Object.assign({ mat: white }, o || {}));

    // --- 3 wheels, each inside a glowing ring (ring sits on the steer pivot: steers, doesn't roll) ---
    const rings = [];
    const wheelAt = (r, w, x, z, front) => {
      kit.wheel(body, r, w, x, z, front);
      const piv = body.userData.wheels[body.userData.wheels.length - 1].pivot;
      rings.push(add(piv, new THREE.TorusGeometry(r + 0.06, 0.035, 6, 24), neon, 0, 0, 0, [0, Math.PI / 2, 0]));
    };
    wheelAt(0.3, 0.26, -0.9, -0.85, false);
    wheelAt(0.3, 0.26, 0.9, -0.85, false);
    wheelAt(0.26, 0.22, 0, 1.32, true);

    // --- hover pod (bobs on its own while the wheels stay on the road) ---
    const pod = new THREE.Group();
    body.add(pod);
    W(pod, G.sph(1, 24, 14), 0, 0.62, 0, { scale: [0.95, 0.4, 1.45] });
    add(pod, new THREE.TorusGeometry(1, 0.035, 6, 40), neon, 0, 0.62, 0, [Math.PI / 2, 0, 0], [1.0, 1.51, 1]); // waist line (just outside the ink outline)
    for (const sx of [-1, 1]) W(pod, G.cap(0.07, 0.22), sx * 0.72, 0.32, -0.85, { rot: [0, 0, Math.PI / 2] }); // wheel arms
    W(pod, G.cyl(0.06, 0.06, 0.34, 8), 0, 0.46, 1.25, { rot: [0.5, 0, 0] }); // nose fork
    add(pod, G.sph(0.07, 10, 8), neon, 0, 0.7, 1.43); // nose light
    // rear thruster: white can, magenta neon ring, dark core
    W(pod, G.cyl(0.24, 0.3, 0.5, 18), 0, 0.62, -1.5, { rot: [Math.PI / 2, 0, 0] });
    add(pod, new THREE.TorusGeometry(0.22, 0.04, 6, 20), neonMag, 0, 0.62, -1.76);
    add(pod, G.cyl(0.19, 0.19, 0.02, 16), new THREE.MeshBasicMaterial({ color: 0x10142a }), 0, 0.62, -1.755, [Math.PI / 2, 0, 0]);
    kit.flame(body, 0, 0.62, -1.78, 0.75);
    // hover pad on top where the orb floats: magenta ring + cyan glow
    add(pod, new THREE.TorusGeometry(0.42, 0.035, 6, 28), neonMag, 0, 1.03, -0.1, [Math.PI / 2, 0, 0]);
    add(pod, new THREE.CircleGeometry(0.38, 20), glowMat, 0, 1.035, -0.1, [-Math.PI / 2, 0, 0]);
    // glow plate under the pod
    add(body, new THREE.CircleGeometry(1, 24), glowMat, 0, 0.1, 0, [-Math.PI / 2, 0, 0], [0.9, 1.45, 1]);
    add(body, new THREE.TorusGeometry(1, 0.03, 4, 32), neon, 0, 0.11, 0, [Math.PI / 2, 0, 0], [0.9, 1.45, 1]);

    // --- the orb (KIKI-8 itself): hover group bobs, head turns with the steering ---
    const hover = new THREE.Group();
    hover.position.set(0, 1.86, -0.1);
    body.add(hover);
    const head = new THREE.Group();
    hover.add(head);
    body.userData.head = head;
    W(head, G.sph(0.62, 26, 18), 0, 0, 0);
    add(head, new THREE.TorusGeometry(0.625, 0.03, 6, 40), neon, 0, 0, 0); // halo line between face and back
    // face screen: a dark glossy visor bulging out of the front
    part(head, G.sph(0.5, 22, 14), SCREEN, 0, 0.02, 0.42, { scale: [1, 0.8, 0.5], outlineScale: 1.04 });
    // ear pods on the halo line
    for (const sx of [-1, 1]) {
      W(head, G.cyl(0.17, 0.17, 0.14, 18), sx * 0.62, 0, 0, { rot: [0, 0, Math.PI / 2] });
      add(head, G.cyl(0.1, 0.1, 0.02, 14), neon, sx * 0.7, 0, 0, [0, 0, Math.PI / 2]);
    }
    // back status light (what the players behind see)
    const backLight = add(head, G.cyl(0.13, 0.13, 0.03, 16), neonMag, 0, 0.05, -0.615, [Math.PI / 2, 0, 0]);
    for (const sx of [-1, 1]) add(head, G.box(0.16, 0.035, 0.03), neon, sx * 0.25, 0.05, -0.565, [0, sx * 0.4, 0]);

    // eye sets on the screen (only one set visible at a time)
    const face = new THREE.Group();
    face.position.set(0, 0.06, 0.655);
    head.add(face);
    const set = () => { const g = new THREE.Group(); face.add(g); return g; };
    const eyesN = set(), eyesHappy = set(), eyesX = set(), eyesUp = set();
    const normEyes = [];
    for (const sx of [-1, 1]) {
      normEyes.push(add(eyesN, G.cap(0.075, 0.1), eyeMat, sx * 0.17, 0, 0, null, [1, 1, 0.35]));
      add(eyesHappy, new THREE.TorusGeometry(0.09, 0.03, 6, 14, Math.PI), eyeMat, sx * 0.17, -0.03, 0, null, [1, 1, 0.4]);
      for (const r of [-1, 1]) add(eyesX, G.box(0.22, 0.045, 0.02), xMat, sx * 0.17, 0, 0, [0, 0, r * 0.785]);
      for (const r of [-1, 1]) add(eyesUp, G.box(0.16, 0.05, 0.02), boostMat, sx * 0.17 + r * 0.055, 0, 0, [0, 0, -r * 0.85]);
    }
    const mouth = add(face, new THREE.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), eyeMat, 0, -0.2, -0.01, [0, 0, Math.PI], [1, 0.7, 0.4]);
    const sets = { n: eyesN, happy: eyesHappy, x: eyesX, up: eyesUp };

    // rotor on top
    W(head, G.cyl(0.045, 0.06, 0.26, 8), 0, 0.72, 0);
    add(head, G.sph(0.08, 12, 8), neonMag, 0, 0.87, 0);
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.88, 0);
    head.add(rotor);
    for (const s of [-1, 1]) {
      W(rotor, G.box(0.62, 0.04, 0.14), s * 0.38, 0, 0, { rot: [s * 0.25, 0, 0] });
      add(rotor, G.sph(0.06, 8, 6), neon, s * 0.71, 0, 0);
    }
    add(rotor, new THREE.CircleGeometry(0.76, 24), discMat, 0, 0, 0, [-Math.PI / 2, 0, 0]);

    // zap sparks: 3 little zigzag arcs around the orb, flickered while holding ZAP
    const sparks = [];
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Group();
      hover.add(a);
      const arm = new THREE.Group();
      arm.position.set(0.74, 0, 0);
      a.add(arm);
      add(arm, G.box(0.03, 0.16, 0.03), sparkMat, 0, 0.1, 0, [0, 0, 0.6]);
      add(arm, G.box(0.03, 0.16, 0.03), sparkMat, 0, -0.02, 0, [0, 0, -0.6]);
      add(arm, G.box(0.03, 0.16, 0.03), sparkMat, 0, -0.14, 0, [0, 0, 0.6]);
      a.visible = false;
      sparks.push(a);
    }

    // --- life ---
    let blinkT = 2.2, spinA = 0;
    const hash = (n) => { n = (n * 2654435761) >>> 0; n ^= n >>> 13; return (n * 1274126177) >>> 0; };
    body.userData.anim.push((t, dt, k) => {
      const fs = k ? Math.abs(k.fs || 0) : 0, steer = k ? (k.steerVis || 0) : 0;
      const boost = !!(k && k.boostT > 0);
      const hit = !!(k && (k.spinT > 0 || k.flipT > 0 || k.flatT > 0));
      const happy = !!(k && (k.kickT > 0 || k.finished));
      // hover: orb bobs and leans forward with speed, pod bobs and rolls into turns
      hover.position.y = 1.86 + Math.sin(t * 4) * 0.06;
      hover.rotation.x = Math.min(0.2, fs * 0.007);
      hover.rotation.z = hit ? Math.sin(t * 22) * 0.35 : -steer * 0.12;
      pod.position.y = Math.sin(t * 5 + 1) * 0.025;
      pod.rotation.z = -steer * 0.07;
      // rotor spins with speed (twice as fast on boost), blur disc shows when fast
      spinA += dt * (7 + fs * 0.9) * (boost ? 2 : 1);
      rotor.rotation.y = spinA;
      discMat.opacity = Math.min(0.3, fs * 0.01 + (boost ? 0.15 : 0));
      // neon pulse
      glowMat.opacity = 0.25 + 0.12 * Math.sin(t * 8) + (boost ? 0.3 : 0);
      backLight.visible = boost ? Math.floor(t * 12) % 2 === 0 : Math.floor(t * 1.5) % 4 !== 3;
      for (const r of rings) r.scale.setScalar(boost ? 1 + 0.08 * Math.sin(t * 30) : 1);
      // face: X when hit, ^^ on boost, happy arcs on a coin / finish, otherwise normal (blink, look at the item)
      const st = hit ? 'x' : boost ? 'up' : happy ? 'happy' : 'n';
      for (const key in sets) sets[key].visible = key === st;
      mouth.rotation.z = hit ? 0 : Math.PI;
      mouth.scale.x = boost || happy ? 1.5 : 1;
      if (st === 'n') {
        blinkT -= dt;
        let sy = 1;
        if (blinkT < 0.1) sy = 0.12;
        if (blinkT < 0) blinkT = 1.8 + ((t * 7.3) % 2.4);
        let ex = steer * 0.05, ey = 0;
        if (k && k.itemRoll > 0) ex = Math.sin(t * 16) * 0.07;           // roulette: eyes dart side to side
        else if (k && k.item) { ex = 0.06; ey = 0.07; sy *= 1.25; }       // holding an item: wide eyes up at it
        eyesN.position.set(ex, ey, 0);
        for (const e of normEyes) e.scale.y = sy;
      }
      // electric arcs while holding ZAP
      const zap = !!(k && k.item === 'zap' && !(k.itemRoll > 0));
      const step = Math.floor(t * 18);
      for (let i = 0; i < 3; i++) {
        const h = hash(step * 3 + i);
        sparks[i].visible = zap && h % 3 !== 0;
        if (sparks[i].visible) { sparks[i].rotation.set(0, (h % 628) / 100, ((h >>> 10) % 300) / 100 - 1.5); }
      }
    });
  },
});

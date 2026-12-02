// PIPI - see CLAUDE.md in this folder for the design notes.
// PIPI the pufferfish, racing in a fishbowl on wheels. Style family: AQUARIUM GLASS (see-through bowl with an ink
// rim, tinted water, bubbles, pebbles, a toy castle, glossy highlights). The fish puffs up (spikes out) with the shield.
'use strict';
LK.registerCharacter({
  id: 'pipi', order: 3, name: 'PIPI', label: 'PUFFER RACER',
  tagline: 'Touch me and I get BIGGER.',
  emoji: '🐡',
  color: 0xff5fa8, accent: 0x3ff0c0,
  stats: { maxSpeed: 29.0, accel: 26, handling: 1.17, weight: 0.72 },
  signature: 'bubble',
  size: 0.95,
  voice: { pitch: 1.45, horn: 'blub' },

  build(body, kit, def) {
    const { G, part } = kit;
    const PINK = def.color, AQUA = def.accent, CREAM = 0xfff0c8, FIN = 0xffb03a, DEEP = 0xd42a78;
    const R = 1.0, BY = 1.5;              // bowl radius, bowl centre height
    const NO = { outline: false };

    // ---------- materials (made once) ----------
    // Glass: see-through with a fresnel INK RIM (the comic outline of a transparent object) + a soft sheen.
    const glass = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tint: { value: new THREE.Color(0xdff6ff) }, ink: { value: new THREE.Color(0x0b0716) } },
      vertexShader: [
        'varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vN = normalize(normalMatrix * normal); vV = -mv.xyz;',
        '  gl_Position = projectionMatrix * mv;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform vec3 tint; uniform vec3 ink; varying vec3 vN; varying vec3 vV;',
        'void main() {',
        '  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));',
        '  float a = 0.10 + 0.42 * f * f;',
        '  vec3 c = tint;',
        '  if (f > 0.93) { c = ink; a = 0.9; }',
        '  gl_FragColor = vec4(c, a);',
        '}'].join('\n'),
    });
    const waterMat = new THREE.MeshLambertMaterial({ color: 0x7ff0ff, emissive: 0x0a3a40, transparent: true, opacity: 0.2, depthWrite: false });
    const surfMat = new THREE.MeshLambertMaterial({ color: 0xa8ecff, emissive: 0x1a5a80, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const bubMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.8 });

    // ---------- the fishbowl kart ----------
    part(body, G.cyl(0.95, 0.78, 0.42, 22), PINK, 0, 0.5, 0);                              // stand / tray
    part(body, new THREE.TorusGeometry(0.93, 0.07, 6, 26), AQUA, 0, 0.7, 0, { rot: [Math.PI / 2, 0, 0] }); // trim
    part(body, G.cap(0.12, 1.1), AQUA, 0, 0.42, 1.05, { rot: [0, 0, Math.PI / 2] });       // front bumper
    for (const sx of [-1, 1]) part(body, G.sph(0.13, 10, 8), 0xfff6c0, sx * 0.5, 0.52, 0.93, { emissive: 0x887744 }); // headlights
    // rear: aquarium AIR PUMP (the engine) + air hose into the bowl + exhaust
    part(body, G.box(0.85, 0.42, 0.42), AQUA, 0, 0.5, -1.12);
    part(body, G.cyl(0.05, 0.05, 1.25, 6), 0x9fe8ff, 0.6, 1.05, -0.95, { rot: [0.32, 0, 0], outline: false });
    part(body, G.cyl(0.1, 0.13, 0.32, 10), 0xc8c8d8, 0, 0.42, -1.38, { rot: [Math.PI / 2, 0, 0] });
    kit.flame(body, 0, 0.42, -1.58, 0.65);
    // tail-fin spoiler: two pink fan fins in a V (reads as "fish" from behind)
    for (const sx of [-1, 1]) part(body, new THREE.ConeGeometry(0.22, 0.6, 4), PINK, sx * 0.6, 0.78, -1.22,
      { rot: [0.25, 0, sx * -1.3], scale: [1, 1, 0.25] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.wheel(body, 0.3, 0.28, sx * 0.95, sz * 0.92, sz > 0);

    // ---------- the bowl ----------
    const bowl = new THREE.Group();
    bowl.position.set(0, BY, 0);
    body.add(bowl);
    const glassMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18, 0, Math.PI * 2, 0.5, Math.PI - 0.5), glass);
    glassMesh.renderOrder = 3;
    bowl.add(glassMesh);
    part(bowl, new THREE.TorusGeometry(R * Math.sin(0.5), 0.06, 6, 24), PINK, 0, R * Math.cos(0.5), 0, { rot: [Math.PI / 2, 0, 0] }); // lip
    // glossy highlights on the glass (upper left, facing back + front so you see one from every side)
    for (const sz of [-1, 1]) {
      const h = new THREE.Mesh(G.sph(0.16, 10, 8), shine);
      h.position.set(-0.45, 0.42, sz * 0.74); h.scale.set(0.5, 1, 0.18); h.rotation.z = 0.5;
      h.renderOrder = 4; bowl.add(h);
      const h2 = new THREE.Mesh(G.sph(0.06, 8, 6), shine);
      h2.position.set(-0.22, 0.62, sz * 0.72); h2.renderOrder = 4; bowl.add(h2);
    }

    // water (sloshes: the whole group tilts around the bowl centre, the shell stays inside the glass)
    const water = new THREE.Group();
    bowl.add(water);
    const WT = 0.86, WY = Math.cos(WT) * (R - 0.04), WR = Math.sin(WT) * (R - 0.04);
    const wMesh = new THREE.Mesh(new THREE.SphereGeometry(R - 0.04, 24, 14, 0, Math.PI * 2, WT, Math.PI - WT), waterMat);
    wMesh.renderOrder = 1; water.add(wMesh);
    const surf = new THREE.Mesh(new THREE.CircleGeometry(WR, 24), surfMat);
    surf.rotation.x = -Math.PI / 2; surf.position.y = WY; surf.renderOrder = 2; water.add(surf);

    // bottom: pebbles + a toy castle + seaweed
    const pebC = [0xffd84a, 0xffffff, 0x3ff0c0];
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.9;
      part(bowl, G.sph(0.11, 8, 6), pebC[i], Math.cos(a) * 0.42, -0.86, Math.sin(a) * 0.36, { outline: false, scale: [1, 0.6, 1] });
    }
    part(bowl, G.cyl(0.12, 0.15, 0.36, 8), 0xffe7b0, 0.58, -0.6, 0.28);                // castle tower
    part(bowl, new THREE.ConeGeometry(0.17, 0.24, 8), 0xff4a4a, 0.58, -0.31, 0.28);      // castle roof
    const weeds = [];
    for (const [x, z, h] of [[-0.5, 0.25, 0.6], [-0.35, -0.45, 0.5]]) {
      const w = new THREE.Group(); w.position.set(x, -0.85, z); bowl.add(w);
      part(w, G.cap(0.06, h), 0x2fbf4a, 0, h / 2 + 0.04, 0, NO);
      weeds.push(w);
    }
    // bubbles (loop up through the water)
    const bubs = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(G.sph(0.045 + (i % 3) * 0.02, 8, 6), bubMat);
      b.renderOrder = 2;
      const fromHose = i < 4;
      bubs.push({ b, x: fromHose ? 0.45 : -0.4 + i * 0.12, z: fromHose ? -0.55 : 0.1 * (i - 5), y: -0.8 + i * 0.22, ph: i * 1.7 });
      bowl.add(b);
    }

    // ---------- PIPI the pufferfish (head group: turns with the steering) ----------
    const fish = new THREE.Group();
    fish.position.set(0, -0.05, 0.02);
    bowl.add(fish);
    const puff = new THREE.Group();          // scaled when puffing
    fish.add(puff);
    const FR = 0.44;
    part(puff, G.sph(FR, 20, 14), PINK, 0, 0, 0);
    part(puff, G.sph(FR * 0.86, 16, 10), CREAM, 0, -0.1, 0.06, { outline: false, scale: [0.95, 0.75, 0.95] }); // belly
    for (const [x, y, z] of [[-0.16, 0.3, -0.18], [0.2, 0.26, -0.2], [0.02, 0.36, 0.05]]) part(puff, G.sph(0.05, 8, 6), DEEP, x, y, z, NO); // spots
    // big bulgy eyes
    const eyes = [];
    for (const sx of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(sx * 0.17, 0.12, 0.3); puff.add(e);
      part(e, G.sph(0.15, 14, 10), 0xffffff, 0, 0, 0);
      const pup = part(e, G.sph(0.075, 10, 8), 0x111111, sx * -0.01, 0, 0.11, NO);
      part(pup, G.sph(0.025, 6, 4), 0xffffff, 0.025, 0.03, 0.06, NO);
      eyes.push({ e, pup, sx });
    }
    part(puff, new THREE.TorusGeometry(0.06, 0.03, 6, 12), DEEP, 0, -0.08, 0.39);         // "O" pout
    // fins
    const fins = [];
    for (const sx of [-1, 1]) {
      const f = new THREE.Group(); f.position.set(sx * 0.36, -0.04, 0.02); puff.add(f);
      part(f, G.sph(0.14, 10, 8), FIN, sx * 0.1, 0, -0.04, { scale: [1, 0.6, 0.2], rot: [0, sx * 0.6, 0] });
      fins.push({ f, sx });
    }
    part(puff, G.sph(0.12, 10, 8), FIN, 0, 0.38, -0.12, { scale: [0.2, 0.8, 1] });         // dorsal
    const tail = new THREE.Group(); tail.position.set(0, 0, -0.36); puff.add(tail);
    for (const sy of [-1, 1]) part(tail, new THREE.ConeGeometry(0.17, 0.4, 4), FIN, 0, sy * 0.13, -0.16,
      { rot: [-Math.PI / 2 + sy * 0.55, 0, 0], scale: [0.3, 1, 1] });
    // spikes: deflated they hide in the skin, puffed they stick out (not on the face)
    const spikes = [], UP = new THREE.Vector3(0, 1, 0), spikeGeo = new THREE.ConeGeometry(0.06, 0.24, 5);
    const N = 26;
    for (let i = 0; i < N && spikes.length < 16; i++) {
      const y = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
      const d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
      if (d.z > 0.62 || Math.abs(d.y) > 0.92) continue;
      const s = part(fish, spikeGeo, FIN, 0, 0, 0);
      s.quaternion.setFromUnitVectors(UP, d);
      spikes.push({ s, d });
    }
    body.userData.head = fish;

    // ---------- personality ----------
    let p = 0, pv = 0, spinA = 0, slosh = 0, pitch = 0, lastFs = 0;
    body.userData.anim.push(function (t, dt, kart) {
      dt = Math.min(dt || 0, 0.05);
      const fs = (kart && kart.fs) || 0, steer = (kart && kart.steerVis) || 0;
      const sp = Math.min(1, Math.abs(fs) / 28);
      // 1) PUFF UP: shield on, holding a bubble, or just got hit (springy overshoot)
      const target = kart && (kart.shieldT > 0 || kart.item === 'bubble' || kart.spinT > 0 || kart.flipT > 0) ? 1 : 0;
      pv += ((target - p) * 90 - pv * 9) * dt; p += pv * dt;
      const ps = 1 + 0.5 * p;
      puff.scale.set(ps, ps * (1 - 0.04 * Math.sin(t * 7) * p), ps);
      const sOut = Math.max(0, p);
      for (const { s, d } of spikes) {
        const r = FR * ps + (sOut - 0.5) * 0.2;
        s.position.set(d.x * r, d.y * r, d.z * r);
        s.scale.setScalar(0.4 + 0.9 * sOut);
      }
      // 2) fins flap faster with speed, tail wags, the fish bobs
      const fl = t * (5 + 16 * sp);
      for (const { f, sx } of fins) f.rotation.y = sx * (0.2 + Math.sin(fl + sx) * (0.25 + 0.35 * sp));
      tail.rotation.y = Math.sin(t * (4 + 10 * sp)) * (0.25 + 0.3 * sp);
      fish.position.y = -0.05 + Math.sin(t * 2.2) * 0.05;
      fish.rotation.x = -0.12 * sp;
      // 3) water sloshes with steering and speed changes (fish leans with it)
      const acc = dt > 0 ? (fs - lastFs) / dt : 0; lastFs = fs;
      slosh = LK.damp ? LK.damp(slosh, steer * 0.32, 5, dt) : steer * 0.32;
      pitch = LK.damp ? LK.damp(pitch, Math.max(-0.25, Math.min(0.25, -acc * 0.02)), 4, dt) : 0;
      water.rotation.z = slosh + Math.sin(t * 6) * 0.03 * Math.abs(steer);
      water.rotation.x = pitch;
      fish.rotation.z = slosh * 0.6;
      for (let i = 0; i < weeds.length; i++) weeds[i].rotation.z = slosh * 1.2 + Math.sin(t * 2 + i * 2) * 0.15;
      // 4) bubbles rise and loop (faster with speed, lots more while puffed)
      const rise = (0.35 + 0.9 * sp + 0.6 * sOut) * dt;
      for (const q of bubs) {
        q.y += rise * (1 + (q.ph % 1));
        if (q.y > WY - 0.04) q.y = -0.82;
        q.b.position.set(q.x + Math.sin(t * 3 + q.ph) * 0.05, q.y, q.z);
      }
      // 5) spin-out: eyes BULGE and the pupils whirl
      const spin = kart && kart.spinT > 0;
      spinA += dt * (spin ? 18 : 0);
      for (const { e, pup, sx } of eyes) {
        const es = spin ? 1.45 + Math.sin(t * 30) * 0.08 : 1 + 0.06 * sp;
        e.scale.setScalar(es);
        if (spin) pup.position.set(Math.cos(spinA * sx) * 0.05, Math.sin(spinA * sx) * 0.05, 0.11);
        else pup.position.set(sx * -0.01 - steer * 0.04, 0, 0.11);
      }
    });
  },
});

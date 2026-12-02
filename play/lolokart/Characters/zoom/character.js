// ZOOM - a cocky 1950s tin-toy rocket robot on a rocket sled. Style: retro tin toy (chrome, red lacquer, rivets,
// fins, wind-up key, glass dome). See CLAUDE.md in this folder for the design notes.
'use strict';
LK.registerCharacter({
  id: 'zoom', order: 7, name: 'ZOOM', label: 'WIND-UP DEMON',
  tagline: 'Wind me up and get out of my way!',
  color: 0xff2a2a, accent: 0xffd21a,
  stats: { maxSpeed: 31.0, accel: 18, handling: 0.78, weight: 0.95 },
  signature: 'turbo',
  size: 1.05,
  voice: { pitch: 1.3, horn: 'beep-beep' },
  emoji: '\u{1F680}',

  build(body, kit, def) {
    const { G, part } = kit;
    const RED = def.color, YELLOW = def.accent;
    const CHROME = 0xc4cbd6, CHROME_E = 0x2c313a;      // tin chrome: light grey + emissive lift = shiny
    const DARKCH = 0x5c6272, WHITE = 0xffffff, INK = 0x15121e;
    const chrome = { emissive: CHROME_E };
    const HY = 0.72, HR = 0.55;                        // hull axis height + radius
    const X = [Math.PI / 2, 0, 0];                     // lay a cylinder along Z (top end points +Z)

    // ---------- the rocket sled ----------
    part(body, G.cyl(HR, HR, 2.2, 18), RED, 0, HY, 0.1, { rot: X });                    // red lacquer tube
    part(body, G.cyl(0.0, HR, 0.8, 18), CHROME, 0, HY, 1.6, { rot: X, emissive: CHROME_E }); // chrome nose cone
    for (const z of [1.2, -1.0]) {                                                       // chrome bands
      const band = new THREE.Mesh(new THREE.TorusGeometry(HR + 0.01, 0.045, 6, 20), kit.toon(CHROME, CHROME_E));
      band.position.set(0, HY, z);
      body.add(band);
    }
    for (const sx of [-1, 1]) {                                                          // white racing stripes
      part(body, G.box(0.1, 0.03, 2.15), WHITE, sx * 0.13, HY + HR - 0.005, 0.1, { outline: false });
    }
    // painted number roundels: white disc + red "7" on each side
    for (const sx of [-1, 1]) {
      part(body, G.cyl(0.25, 0.25, 0.03, 18), WHITE, sx * (HR + 0.005), HY, 0.35, { rot: [0, 0, Math.PI / 2], outlineScale: 1.12 });
      part(body, G.box(0.03, 0.05, 0.22), RED, sx * (HR + 0.025), HY + 0.12, 0.35, { outline: false });
      part(body, G.box(0.03, 0.26, 0.055), RED, sx * (HR + 0.025), HY - 0.02, 0.35 + sx * 0.02, { rot: [-sx * 0.38, 0, 0], outline: false });
    }
    // THE giant rocket nozzle (bell flares out backwards), yellow lip, hot core
    part(body, G.cyl(0.46, 0.8, 0.8, 20), DARKCH, 0, HY, -1.4, { rot: X, emissive: 0x22252c });
    part(body, G.cyl(0.62, 0.62, 0.02, 18), 0xff6a1a, 0, HY, -1.815, { rot: X, emissive: 0xff3a00, outline: false });
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.075, 8, 24), kit.toon(YELLOW, 0x332200));
    lip.position.set(0, HY, -1.8);
    body.add(lip);
    kit.flame(body, 0, HY, -1.8, 2.0);

    // twin big swept fins (groups so they can rattle) with chrome leading edge + round tail light
    const fins = [];
    for (const sx of [-1, 1]) {
      const fin = new THREE.Group();
      fin.position.set(sx * 0.4, HY + 0.3, -0.85);
      fin.rotation.set(-0.55, 0, -sx * 0.42);
      fin.userData.base = fin.rotation.z;
      body.add(fin);
      part(fin, G.box(0.09, 1.25, 0.9), RED, 0, 0.62, 0);
      part(fin, G.box(0.12, 1.25, 0.09), CHROME, 0, 0.62, 0.47, { outline: false, emissive: CHROME_E });
      part(fin, G.sph(0.13, 12, 8), 0xff2010, 0, 1.12, -0.42, { emissive: 0xcc1100 });   // tail light at the tip
      fins.push(fin);
    }
    // round tail lights on the hull too, flanking the nozzle
    for (const sx of [-1, 1]) part(body, G.cyl(0.1, 0.1, 0.06, 12), 0xff2010, sx * 0.62, HY + 0.62, -1.05, { rot: X, emissive: 0xaa0a00 });

    // rivets: one InstancedMesh for the whole sled (rings at the bands + rows on the fins' roots)
    const rivetSpots = [];
    for (const z of [1.12, -0.9]) for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      rivetSpots.push([Math.cos(a) * (HR + 0.02), HY + Math.sin(a) * (HR + 0.02), z]);
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) rivetSpots.push([sx * (HR - 0.02), HY + 0.2, 0.95 - i * 0.3]);
    const rivets = new THREE.InstancedMesh(G.sph(0.04, 6, 4), kit.toon(CHROME, CHROME_E), rivetSpots.length);
    const mtx = new THREE.Matrix4();
    rivetSpots.forEach((p, i) => rivets.setMatrixAt(i, mtx.makeTranslation(p[0], p[1], p[2])));
    rivets.instanceMatrix.needsUpdate = true;
    body.add(rivets);

    // wheels: chunky rear, small front, chrome bumper doubles as the front axle
    part(body, G.box(2.0, 0.1, 0.16), 0x333333, 0, 0.5, -0.85, { outline: false });
    part(body, G.cap(0.07, 1.4), CHROME, 0, 0.32, 1.25, { rot: [0, 0, Math.PI / 2], emissive: CHROME_E });
    kit.wheel(body, 0.32, 0.26, -0.78, 1.25, true); kit.wheel(body, 0.32, 0.26, 0.78, 1.25, true);
    kit.wheel(body, 0.5, 0.44, -0.98, -0.85, false); kit.wheel(body, 0.5, 0.44, 0.98, -0.85, false);

    // cockpit collar + steering wheel
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 18), kit.toon(CHROME, CHROME_E));
    collar.position.set(0, HY + HR - 0.02, -0.2);
    collar.rotation.x = Math.PI / 2;
    body.add(collar);
    kit.steeringWheel(body, 1.5, 0.45);

    // ---------- the tin robot ----------
    const bot = new THREE.Group();
    bot.position.set(0, 1.32, -0.2);
    body.add(bot);
    part(bot, G.box(0.72, 0.6, 0.5), RED, 0, 0.3, 0);                                   // boxy tin torso
    part(bot, G.box(0.74, 0.08, 0.52), CHROME, 0, 0.04, 0, { outline: false, emissive: CHROME_E }); // chrome belt
    // chest dial (needle follows speed)
    part(bot, G.cyl(0.14, 0.14, 0.03, 16), WHITE, 0, 0.36, 0.26, { rot: X, outline: false });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 16), kit.toon(CHROME, CHROME_E));
    rim.position.set(0, 0.36, 0.27);
    bot.add(rim);
    const needle = new THREE.Group();
    needle.position.set(0, 0.36, 0.285);
    bot.add(needle);
    part(needle, G.box(0.025, 0.12, 0.01), RED, 0, 0.05, 0, { outline: false });
    // chrome arms to the wheel
    for (const sx of [-1, 1]) part(bot, G.cap(0.085, 0.5), CHROME, sx * 0.3, 0.3, 0.32, { rot: [1.45, 0, sx * 0.38], emissive: CHROME_E });
    // the big brass wind-up key on the back (turns!)
    const key = new THREE.Group();
    key.position.set(0, 0.56, -0.25);
    bot.add(key);
    part(key, G.cyl(0.05, 0.05, 0.4, 8), YELLOW, 0, 0, -0.2, { rot: X });
    const bowGeo = new THREE.TorusGeometry(0.22, 0.07, 8, 16);
    for (const sx of [-1, 1]) part(key, bowGeo, YELLOW, sx * 0.27, 0, -0.42, { scale: [1.25, 0.9, 1], emissive: 0x2a1a00 });
    part(bot, G.cyl(0.07, 0.09, 0.16, 10), CHROME, 0, 0.66, 0, { outline: false, emissive: CHROME_E }); // neck

    // head: boxy chrome tin head under a glass dome
    const head = new THREE.Group();
    head.position.set(0, 0.98, 0.02);
    bot.add(head);
    part(head, G.box(0.66, 0.5, 0.52), CHROME, 0, 0, 0, { emissive: CHROME_E });
    const eyes = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(sx * 0.155, 0.05, 0.27);
      head.add(eye);
      part(eye, G.sph(0.135, 14, 10), WHITE, 0, 0, 0, { scale: [1, 1.15, 0.5] });
      part(eye, G.sph(0.065, 10, 8), INK, sx * -0.015, 0, 0.055, { outline: false });
      eyes.push(eye);
      // cocky brows: the right one cocked up
      part(head, G.box(0.2, 0.045, 0.03), RED, sx * 0.16, sx > 0 ? 0.24 : 0.2, 0.27, { rot: [0, 0, sx > 0 ? 0.32 : 0.12], outline: false });
    }
    part(head, G.box(0.3, 0.075, 0.04), WHITE, 0.04, -0.15, 0.265, { rot: [0, 0, 0.14], outlineScale: 1.15 }); // smirk grille
    // glass dome + chrome collar + glint
    const dome = new THREE.Mesh(G.sph(0.56, 20, 14), new THREE.MeshPhongMaterial({
      color: 0xc8f2ff, transparent: true, opacity: 0.26, shininess: 120, specular: 0xffffff, depthWrite: false,
    }));
    dome.position.set(0, 0.06, 0);
    head.add(dome);
    part(head, G.sph(0.08, 8, 6), WHITE, -0.22, 0.36, 0.3, { scale: [0.6, 1.5, 0.4], rot: [0, 0, 0.6], outline: false });
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 20), kit.toon(CHROME, CHROME_E));
    domeRing.position.set(0, -0.27, 0);
    domeRing.rotation.x = Math.PI / 2;
    head.add(domeRing);
    // springy antenna ears out of the collar
    const ears = [];
    for (const sx of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(sx * 0.52, -0.22, 0);
      ear.rotation.z = -sx * 0.5;
      head.add(ear);
      part(ear, G.cyl(0.03, 0.04, 0.5, 6), DARKCH, 0, 0.25, 0, { outline: false });
      part(ear, G.sph(0.1, 10, 8), RED, 0, 0.53, 0, { emissive: 0x551010 });
      ears.push({ g: ear, sx, base: ear.rotation.z, a: 0, v: 0 });
    }
    body.userData.head = head;

    // ---------- personality ----------
    let prevSteer = 0, prevAir = false, keyTurn = 0;
    body.userData.anim.push((t, dt, k) => {
      const fs = Math.abs(k.fs || 0);
      const sp = Math.min(1, fs / 32);
      const boost = (k.boostT || 0) > 0 || (k.turboT || 0) > 0 ? 1 : 0;
      const turbo = (k.turboT || 0) > 0 ? 1 : boost * 0.5;
      const steer = k.steerVis || 0;
      const d = Math.min(dt || 0, 0.05);
      // wind-up key: turns with speed, whirs when boosting
      keyTurn += d * (1.5 + sp * 9 + boost * 16);
      key.rotation.z = keyTurn;
      // fins rattle on turbo (a little shiver at top speed)
      const shake = turbo * 0.09 + sp * sp * 0.015;
      for (let i = 0; i < 2; i++) {
        const f = fins[i];
        f.rotation.z = f.userData.base + Math.sin(t * 61 + i * 2.1) * shake;
        f.position.y = HY + 0.3 + Math.sin(t * 47 + i) * shake * 0.3;
      }
      // antenna ears: damped springs kicked by steering changes and landings
      const air = k.grounded === false;
      const landKick = prevAir && !air ? 1 : 0;
      const ds = (steer - prevSteer) / Math.max(d, 1e-3);
      prevAir = air; prevSteer = steer;
      for (const e of ears) {
        // spring (k=160, damping 7) + kicks: steering flicks swing both ears, a landing splays them out
        e.v += (-e.a * 160 - e.v * 7) * d - LK.clamp(ds, -8, 8) * 0.25 * d * 10 + landKick * -e.sx * 5;
        e.a = LK.clamp(e.a + e.v * d, -0.8, 0.8);
        e.g.rotation.z = e.base + e.a + steer * 0.18 + (air ? -e.sx * 0.15 : 0);
        e.g.rotation.x = -0.5 * sp - boost * 0.3;
      }
      // eyes blink every few seconds (both together), squint when boosting
      const ph = (t + (k.id || 0) * 0.77) % 3.4;
      const blink = ph < 0.12 ? 0.12 : 1;
      for (const e of eyes) e.scale.y = blink * (boost ? 0.7 : 1);
      // chest dial needle follows speed, buzzes at the red line
      needle.rotation.z = 1.25 - sp * 2.5 + (boost ? Math.sin(t * 50) * 0.12 : 0);
    });
  },
});

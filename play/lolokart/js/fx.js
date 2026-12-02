// 3D visuals of coins, item boxes, the 8 powers and particles. Browser only (never loaded in Node / on the server).
//   const fx = new LK.FX(scene, race);   fx.event(e) for every race event;   fx.update(dt, clock, camera) per frame
//   LK.FX.setGhost(kartModel, on)        see-through ghost look for a kart model (main.js calls it)
// Toon look like kartmodel.js (MeshToonMaterial + black inverted-hull outlines). Cheap: instanced coins, boxes
// and particles, pooled objects, nothing allocated per frame.
'use strict';
(function (LK) {
  const PI = Math.PI;
  const M = {}; // shared materials, made once
  function mats() {
    if (M.gold) return M;
    const grad = LK.toon(0xffffff).gradientMap;
    M.grad = grad;
    M.gold = LK.toon(0xffd21a, 0x5a3a00);
    M.outline = LK.Kit.OUTLINE;
    M.box = new THREE.MeshToonMaterial({ color: 0xffffff, map: qTexture(), gradientMap: grad, emissive: 0x222222 });
    M.particle = new THREE.MeshBasicMaterial({ color: 0xffffff });
    M.ghost = new THREE.MeshToonMaterial({ color: 0xe4ecff, gradientMap: grad, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x223355 });
    M.bubble = new THREE.MeshToonMaterial({ color: 0x8af0ff, gradientMap: grad, transparent: true, opacity: 0.3, depthWrite: false, emissive: 0x114455 });
    M.bolt = new THREE.MeshBasicMaterial({ color: 0xfff35a, side: THREE.DoubleSide });
    M.magnet = new THREE.MeshBasicMaterial({ color: 0xff2fd6, transparent: true, opacity: 0.75 });
    M.magnet2 = new THREE.MeshBasicMaterial({ color: 0x19f7ff, transparent: true, opacity: 0.75 });
    M.cloud = LK.toon(0x8c8ca8);
    M.goo = LK.toon(0x5ae02a, 0x0c3a00);
    M.glove = LK.toon(0xff2f4a, 0x330000);
    M.white = LK.toon(0xffffff);
    M.black = LK.toon(0x111111);
    M.spring = LK.toon(0xc8c8d4);
    M.star = LK.toon(0xffe81a, 0x665500);
    return M;
  }

  function qTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118);
    g.font = 'bold 96px Bungee, Arial Black, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#111'; g.strokeText('?', 64, 70);
    g.fillStyle = '#fffbe0'; g.fillText('?', 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  function outlined(parent, geo, mat, x, y, z, s) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    const o = new THREE.Mesh(geo, M.outline);
    o.scale.setScalar(s || 1.1);
    m.add(o);
    parent.add(m);
    return m;
  }

  function starGeometry(r) {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + PI / 2, rr = i % 2 ? r * 0.45 : r;
      if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: r * 0.3, bevelEnabled: false });
    g.center();
    return g;
  }

  // a zigzag lightning ribbon, top at y=0 going down to y=-h
  function boltGeometry(h) {
    const pts = [[0, 0], [0.35, -0.25 * h], [-0.1, -0.45 * h], [0.3, -0.7 * h], [-0.15, -h]];
    const p = [], w = 0.14;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      p.push(x0 - w, y0, 0, x0 + w, y0, 0, x1 + w, y1, 0, x0 - w, y0, 0, x1 + w, y1, 0, x1 - w, y1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return g;
  }

  const RAINBOW = [0xff3b3b, 0xffa21a, 0xffe81a, 0x5ae02a, 0x19f7ff, 0x6a5cff, 0xff2fd6];
  const PN = 480, FN = 48;
  // comic words: [text, starburst colour (css), flash colour]; by power first, then by hit kind
  const HIT_WORDS = {
    goo: ['SPLAT!', '#5ae02a', 0x9bff5a], boing: ['BOING!', '#ff3b3b', 0xffd0d0], zap: ['ZAP!', '#ffe81a', 0xfff35a],
    honk: ['HONK!', '#ffa21a', 0xffe0a0], flat: ['SQUISH!', '#ff8ad8', 0xffffff], shrink: ['ZAP!', '#ffe81a', 0xfff35a],
    flip: ['BOING!', '#ff3b3b', 0xffd0d0], spin: ['WHAM!', '#ff8a1a', 0xffffff],
  };
  const BUMP_WORDS = [['BONK!', '#ffe81a'], ['BAM!', '#ff8a1a'], ['POW!', '#ff3b8a'], ['WHAM!', '#19f7ff'], ['THUD!', '#b48aff']];

  class FX {
    constructor(scene, race) {
      mats();
      this.race = race; this.tr = race.track;
      this.root = new THREE.Group();
      scene.add(this.root);
      this.d = new THREE.Object3D();
      this.col = new THREE.Color();
      this.t = 0;
      this.geo = {
        coin: (() => { const g = new THREE.CylinderGeometry(0.55, 0.55, 0.16, 18); g.rotateX(PI / 2); return g; })(),
        box: new THREE.BoxGeometry(1.5, 1.5, 1.5),
        part: new THREE.IcosahedronGeometry(0.2, 0),
        sph: new THREE.SphereGeometry(1, 16, 12),
        sphLo: new THREE.SphereGeometry(1, 10, 8),
        torus: new THREE.TorusGeometry(1.9, 0.07, 6, 40),
        spring: new THREE.TorusGeometry(0.24, 0.06, 6, 14),
        cyl: new THREE.CylinderGeometry(0.4, 0.45, 0.35, 14),
        star: starGeometry(0.28),
        bolt: boltGeometry(2.4),
        ring: (() => { const g = new THREE.RingGeometry(0.86, 1, 48); g.rotateX(-PI / 2); return g; })(),
      };
      this.buildCoins();
      this.buildBoxes();
      this.buildParticles();
      this.buildFlyCoins();
      this.objMeshes = new Map();
      this.seen = new Set();
      this.pool = { goo: [], boing: [] };
      this.kfx = race.karts.map((k) => this.buildKartFx(k));
      this.rings = [];
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(this.geo.ring, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xffa21a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
        m.visible = false; m.userData.t = -1;
        this.root.add(m);
        this.rings.push(m);
      }
      this.ringI = 0;
      // comic impact words ("BONK!") on a starburst, and white impact flashes
      this.words = [];
      for (let i = 0; i < 8; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }));
        s.visible = false; s.renderOrder = 10; s.userData.t = 1; s.userData.dur = 1;
        this.root.add(s);
        this.words.push(s);
      }
      this.wordI = 0;
      this.flashes = [];
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(this.geo.sphLo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
        m.visible = false; m.userData.t = 1; m.renderOrder = 3;
        this.root.add(m);
        this.flashes.push(m);
      }
      this.flashI = 0;
    }

    // a comic word over a jagged starburst; size in metres
    word(x, y, z, text, color, size, mine) {
      const s = this.words[this.wordI];
      this.wordI = (this.wordI + 1) % this.words.length;
      s.material.map = wordTexture(text, color);
      s.material.needsUpdate = true;
      s.material.rotation = (Math.random() - 0.5) * 0.5;
      s.position.set(x + (Math.random() - 0.5) * 1.4, y + Math.random() * 0.6, z + (Math.random() - 0.5) * 1.4);
      const u = s.userData;
      u.t = 0; u.dur = 0.75; u.size = size || 2.4; u.y0 = s.position.y; u.vy = mine ? 1.2 : 2;
      s.visible = true;
    }
    impact(x, y, z, size, color) {
      const m = this.flashes[this.flashI];
      this.flashI = (this.flashI + 1) % this.flashes.length;
      m.position.set(x, y, z);
      m.material.color.setHex(color || 0xffffff);
      m.userData.t = 0; m.userData.size = size || 1.5;
      m.visible = true;
    }
    updateWords(dt) {
      for (const s of this.words) {
        if (!s.visible) continue;
        const u = s.userData;
        u.t += dt;
        const f = u.t / u.dur;
        if (f >= 1) { s.visible = false; continue; }
        const sc = u.size * (f < 0.18 ? pop(f / 0.18) : 1 + (f - 0.18) * 0.15);
        s.scale.set(sc, sc, 1);
        s.position.y = u.y0 + u.vy * u.t;
        s.material.opacity = f > 0.7 ? 1 - (f - 0.7) / 0.3 : 1;
      }
      for (const m of this.flashes) {
        if (!m.visible) continue;
        const u = m.userData;
        u.t += dt;
        const f = u.t / 0.18;
        if (f >= 1) { m.visible = false; continue; }
        m.scale.setScalar(u.size * (0.4 + f * 1.3));
        m.material.opacity = 0.7 * (1 - f);
      }
    }

    // ------------------------------------------------------------ builders
    inst(geo, mat, n) {
      const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; // instances are spread over the whole track
      this.root.add(m);
      return m;
    }
    buildCoins() {
      const n = this.tr.coinSpots.length;
      this.coinMesh = this.inst(this.geo.coin, M.gold, n);
      this.coinOut = this.inst(this.geo.coin, M.outline, n);
      if (!n) this.coinMesh.visible = this.coinOut.visible = false;
    }
    buildBoxes() {
      const n = this.tr.boxSpots.length;
      this.boxMesh = this.inst(this.geo.box, M.box, n);
      this.boxOut = this.inst(this.geo.box, M.outline, n);
      for (let i = 0; i < Math.max(1, n); i++) this.boxMesh.setColorAt(i, this.col.setHex(RAINBOW[i % RAINBOW.length]));
      if (!n) this.boxMesh.visible = this.boxOut.visible = false;
    }
    buildParticles() {
      this.pMesh = this.inst(this.geo.part, M.particle, PN);
      const F = () => new Float32Array(PN);
      this.p = { x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), life: F(), max: F(), size: F(), grow: F(), grav: F(), drag: F(), spin: F() };
      this.pAlive = new Uint8Array(PN);
      this.pNext = 0;
      this.d.scale.setScalar(0); this.d.updateMatrix();
      for (let i = 0; i < PN; i++) { this.pMesh.setMatrixAt(i, this.d.matrix); this.pMesh.setColorAt(i, this.col.setHex(0xffffff)); }
      this.d.scale.setScalar(1);
    }
    buildFlyCoins() {
      this.fMesh = this.inst(this.geo.coin, M.gold, FN);
      const F = () => new Float32Array(FN);
      this.f = { sx: F(), sy: F(), sz: F(), x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), t: F(), dur: F(), tgt: new Int8Array(FN) };
      this.fAlive = new Uint8Array(FN);
      this.fNext = 0;
      this.d.scale.setScalar(0); this.d.updateMatrix();
      for (let i = 0; i < FN; i++) this.fMesh.setMatrixAt(i, this.d.matrix);
      this.d.scale.setScalar(1);
    }
    buildKartFx(k) {
      const dr = LK.DRIVERS.find((x) => x.id === k.driverId) || {};
      const g = { size: dr.size || 1, flash: 0, smoke: 0, dust: 0, mag: 0 };
      const R = this.root;
      g.bubble = new THREE.Mesh(this.geo.sph, M.bubble);
      g.bubble.renderOrder = 2;
      const hi = new THREE.Mesh(this.geo.sphLo, M.white);
      hi.position.set(-0.45, 0.55, 0.55); hi.scale.set(0.14, 0.2, 0.08);
      g.bubble.add(hi);
      g.bubble.visible = false; R.add(g.bubble);

      g.cloud = new THREE.Group();
      outlined(g.cloud, this.geo.sphLo, M.cloud, 0, 0, 0, 1.08).scale.set(0.75, 0.55, 0.6);
      outlined(g.cloud, this.geo.sphLo, M.cloud, -0.65, -0.1, 0, 1.08).scale.set(0.5, 0.4, 0.45);
      outlined(g.cloud, this.geo.sphLo, M.cloud, 0.65, -0.12, 0, 1.08).scale.set(0.55, 0.42, 0.45);
      g.bolt = new THREE.Mesh(this.geo.bolt, M.bolt);
      g.bolt.position.y = -0.35;
      g.cloud.add(g.bolt);
      g.cloud.visible = false; R.add(g.cloud);

      g.magnet = new THREE.Group();
      const r1 = new THREE.Mesh(this.geo.torus, M.magnet), r2 = new THREE.Mesh(this.geo.torus, M.magnet2);
      r1.rotation.x = PI / 2; r2.rotation.x = PI / 2; r2.scale.setScalar(0.72);
      g.magnet.add(r1, r2); g.mr1 = r1; g.mr2 = r2;
      g.magnet.visible = false; R.add(g.magnet);

      g.stars = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const s = outlined(g.stars, this.geo.star, M.star, Math.cos((i / 3) * PI * 2) * 0.95, 0, Math.sin((i / 3) * PI * 2) * 0.95, 1.15);
        s.userData.ph = i * 2.1;
      }
      g.stars.visible = false; R.add(g.stars);
      return g;
    }
    makeObj(type) {
      const g = new THREE.Group();
      if (type === 'goo') {
        outlined(g, this.geo.sph, M.goo, 0, 0.12, 0, 1.08).scale.set(1.35, 0.3, 1.15);
        outlined(g, this.geo.sphLo, M.goo, 0.5, 0.35, -0.3, 1.15).scale.setScalar(0.28);
        outlined(g, this.geo.sphLo, M.goo, -0.55, 0.3, 0.35, 1.15).scale.setScalar(0.2);
        for (const sx of [-1, 1]) {
          const e = outlined(g, this.geo.sphLo, M.white, sx * 0.25, 0.42, 0.45, 1.12); e.scale.set(0.2, 0.22, 0.12);
          const p = new THREE.Mesh(this.geo.sphLo, M.black); p.position.set(sx * 0.25, 0.42, 0.56); p.scale.setScalar(0.09); g.add(p);
        }
      } else {
        const glove = outlined(g, this.geo.sph, M.glove, 0, 0, 0.95, 1.1); glove.scale.set(0.58, 0.52, 0.62);
        outlined(g, this.geo.sphLo, M.glove, 0.48, 0.12, 0.8, 1.12).scale.setScalar(0.24);
        const cuff = outlined(g, this.geo.cyl, M.white, 0, 0, 0.32, 1.1); cuff.rotation.x = PI / 2;
        const spring = new THREE.Group();
        for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(this.geo.spring, M.spring); t.position.z = -i * 0.22; spring.add(t); }
        g.add(spring);
        g.userData.spring = spring;
      }
      this.root.add(g);
      return g;
    }

    // ------------------------------------------------------------ particles
    spawn(x, y, z, vx, vy, vz, life, size, color, grav, grow, drag) {
      const i = this.pNext, p = this.p;
      this.pNext = (i + 1) % PN;
      p.x[i] = x; p.y[i] = y; p.z[i] = z; p.vx[i] = vx; p.vy[i] = vy; p.vz[i] = vz;
      p.life[i] = p.max[i] = life; p.size[i] = size; p.grav[i] = grav == null ? 18 : grav; p.grow[i] = grow || 0;
      p.drag[i] = drag || 0; p.spin[i] = Math.random() * 6;
      this.pAlive[i] = 1;
      this.pMesh.setColorAt(i, this.col.setHex(color));
      this.pColDirty = true;
    }
    burst(x, y, z, n, speed, colors, life, size, grav, up) {
      for (let j = 0; j < n; j++) {
        const a = Math.random() * PI * 2, e = Math.random() * 0.9 + 0.1, s = speed * (0.5 + Math.random() * 0.6);
        const c = typeof colors === 'number' ? colors : colors[(Math.random() * colors.length) | 0];
        this.spawn(x, y, z, Math.cos(a) * s * e, (up || 0.6) * s * Math.random() + (up ? s * 0.3 : 0), Math.sin(a) * s * e,
          life * (0.7 + Math.random() * 0.5), size * (0.7 + Math.random() * 0.6), c, grav, 0, 1.5);
      }
    }
    puff(x, y, z, n, color, size) {
      for (let j = 0; j < n; j++) {
        const a = Math.random() * PI * 2;
        this.spawn(x, y, z, Math.cos(a) * 3, 1 + Math.random() * 2, Math.sin(a) * 3, 0.6 + Math.random() * 0.3, size || 0.7, color, -2, 2.2, 3);
      }
    }
    flyCoin(x, y, z, tgt, vx, vy, vz) {
      const i = this.fNext, f = this.f;
      this.fNext = (i + 1) % FN;
      f.sx[i] = f.x[i] = x; f.sy[i] = f.y[i] = y; f.sz[i] = f.z[i] = z;
      f.vx[i] = vx || 0; f.vy[i] = vy || 0; f.vz[i] = vz || 0;
      f.t[i] = 0; f.tgt[i] = tgt; f.dur[i] = tgt >= 0 ? 0.28 : 0.9;
      this.fAlive[i] = 1;
    }

    // ------------------------------------------------------------ events
    event(e) {
      const r = this.race, k = e.id != null ? r.karts[e.id] : null;
      const kx = k ? k.x : 0, ky = k ? k.y + 1 : 0, kz = k ? k.z : 0;
      switch (e.type) {
        case 'coin': {
          const s = this.tr.coinSpots[e.c];
          if (!s) break;
          this.flyCoin(s.x, s.y, s.z, e.id);
          this.burst(s.x, s.y, s.z, 5, 5, [0xffe81a, 0xffffff], 0.4, 0.5, 4);
          break;
        }
        case 'box': {
          const s = this.tr.boxSpots[e.b];
          if (!s) break;
          this.burst(s.x, s.y, s.z, 22, 11, RAINBOW, 0.7, 0.8, 16, 0.9);
          this.puff(s.x, s.y, s.z, 4, 0xffffff, 0.9);
          break;
        }
        case 'hit': {
          const W = HIT_WORDS[e.power] || HIT_WORDS[e.kind] || HIT_WORDS.spin;
          // my own hits already get a big HUD banner: no 3D word on my kart, the others get one
          if (e.id !== this.meId) this.word(kx, ky + 2.2, kz, W[0], W[1], 2.7);
          this.impact(kx, ky + 0.3, kz, 1.6, W[2]);
          this.ring(kx, k.y + 0.5, kz, 0);
          this.burst(kx, ky + 0.8, kz, 22, 10, [0xffe81a, 0xffffff, 0xffa21a, W[2]], 0.6, 0.6, 10, 1);
          this.burst(kx, ky + 0.6, kz, 10, 14, [0xffffff, 0xffe81a], 0.3, 0.35, 0, 0.3);
          if (e.kind === 'flip') this.puff(kx, ky - 0.5, kz, 8, 0xd8c8a8, 1.0);
          if (e.kind === 'flat') this.puff(kx, ky - 0.6, kz, 10, 0xffffff, 0.8);
          if (e.kind === 'shrink') { this.kfx[e.id].flash = 0.45; this.burst(kx, ky, kz, 10, 8, [0xfff35a, 0xffffff], 0.4, 0.4, 0); }
          if (e.power === 'goo') this.burst(kx, ky - 0.6, kz, 14, 6, [0x5ae02a, 0x9bff5a], 0.6, 0.6, 18, 1);
          for (let j = 0; j < (e.drop || 0); j++) {
            const a = Math.random() * PI * 2;
            this.flyCoin(kx, ky + 0.5, kz, -1, Math.cos(a) * 5, 9 + Math.random() * 3, Math.sin(a) * 5);
          }
          break;
        }
        case 'shield': {
          const g = this.kfx[e.id], s = 2.1 * g.size;
          this.burst(kx, ky, kz, 26, 10, [0x8af0ff, 0xffffff, 0x5ad8ff], 0.5, 0.55, 2, 0.4);
          this.impact(kx, ky, kz, s, 0x8af0ff);
          if (e.id !== this.meId) this.word(kx, ky + 2.2, kz, 'BLOCKED!', '#5ad8ff', 3);
          break;
        }
        case 'use': {
          const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
          switch (e.power) {
            case 'turbo': this.burst(kx - fx * 2, ky, kz - fz * 2, 18, 9, [0xff4a1a, 0xffa21a, 0xffe81a], 0.5, 0.6, -2); break;
            case 'goo': this.burst(kx - fx * 3, ky - 0.4, kz - fz * 3, 14, 6, [0x5ae02a, 0x9bff5a], 0.5, 0.55, 18, 1); break;
            case 'boing': this.puff(kx + fx * 2, ky, kz + fz * 2, 5, 0xffffff, 0.7); break;
            case 'bubble': this.burst(kx, ky, kz, 16, 5, [0x8af0ff, 0xffffff], 0.6, 0.45, -3); break;
            case 'zap': this.burst(kx, ky + 1.5, kz, 18, 9, [0xfff35a, 0xffffff], 0.5, 0.45, 0); break;
            case 'magnet': this.burst(kx, ky, kz, 18, 8, [0xff2fd6, 0x19f7ff], 0.6, 0.45, 0); break;
            case 'ghost': this.puff(kx, ky, kz, 12, 0xf0f4ff, 1.0); break;
            case 'honk': this.ring(kx, k.y + 0.4, kz, 0); this.ring(kx, k.y + 0.8, kz, 0.12); this.puff(kx, ky, kz, 6, 0xffe0a0, 0.8); break;
          }
          break;
        }
        case 'poof': this.puff(e.x, e.y, e.z, 9, e.power === 'goo' ? 0x9bff5a : 0xdddddd, 0.7); break;
        case 'bump': {
          const a = r.karts[e.a], b = r.karts[e.b];
          if (!a || !b || e.power <= 3) break;
          const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2 + 0.8, z = (a.z + b.z) / 2;
          const big = Math.min(1, (e.power - 3) / 9); // 0 = a nudge, 1 = a huge crash
          this.burst(x, y, z, 8 + Math.round(big * 20), 8 + big * 8, [0xffe81a, 0xffffff, 0xff8a1a], 0.35 + big * 0.2, 0.35 + big * 0.2, 14, 0.8);
          this.impact(x, y, z, 0.7 + big * 1.1, 0xfff2a0);
          if (e.power > 5) {
            const w = BUMP_WORDS[(Math.random() * BUMP_WORDS.length) | 0];
            this.word(x, y + 1.4, z, big > 0.75 ? 'KA-BLAM!' : w[0], w[1], 1.8 + big * 1.6, e.a === this.meId || e.b === this.meId);
          }
          if (big > 0.5) this.ring(x, y - 0.6, z, 0);
          break;
        }
        case 'wall': {
          if (!k || e.power < 8) break;
          const s = this.tr.s[k.idx], side = k.lat > 0 ? 1 : -1;
          const wx = k.x + (s ? s.rx * side * 1.1 : 0), wz = k.z + (s ? s.rz * side * 1.1 : 0);
          this.burst(wx, k.y + 0.6, wz, 14, 9, [0xffe81a, 0xffffff, 0xff8a1a], 0.35, 0.3, 16, 0.7);
          this.impact(wx, k.y + 0.6, wz, 1.2, 0xffe8a0);
          if (e.power > 12) this.word(wx, k.y + 2, wz, 'CLANG!', '#c8d4e0', 2.2, e.id === this.meId);
          break;
        }
        case 'boost': if (k) this.burst(kx, ky - 0.4, kz, 6, 5, [0xffa21a, 0xffe81a], 0.35, 0.4, 6); break;
        case 'land': if (k && e.power > 12) this.puff(kx, k.y + 0.2, kz, 6, 0xe8dcc8, 0.8); break;
      }
    }
    ring(x, y, z, delay) {
      const m = this.rings[this.ringI];
      this.ringI = (this.ringI + 1) % this.rings.length;
      m.position.set(x, y, z);
      m.userData.t = -delay;
      m.visible = false;
    }

    // ------------------------------------------------------------ per frame
    update(dt, t, camera) {
      this.t = t;
      const r = this.race, d = this.d;
      // moving obstacles follow the race clock
      const ob = this.tr.obstacles, op = this.obPos || (this.obPos = {});
      for (let i = 0; i < ob.length; i++) {
        const o = ob[i];
        if (!o.move || !o.mesh) continue;
        const q = this.tr.obstaclePos(o, r.time, op), w = Math.cos((r.time * PI * 2) / o.move.period + o.phase);
        o.mesh.position.set(q.x, q.y, q.z);
        const s = this.tr.s[o.i];
        if (o.mesh.userData.roll) { o.mesh.rotation.y = s.yaw; o.mesh.userData.roll.rotation.z = -(q.lat - o.lat) / o.r; }
        else { o.mesh.rotation.y = Math.atan2(s.rx * w, s.rz * w); o.mesh.rotation.z = Math.sin(t * 9 + i) * 0.12; }
      }
      // coins
      const cs = this.tr.coinSpots;
      for (let i = 0; i < cs.length; i++) {
        const s = cs[i], ct = r.coinT[i];
        let sc = 1;
        if (ct > 0) sc = ct < 0.35 ? pop(1 - ct / 0.35) : 0;
        d.position.set(s.x, s.y + Math.sin(t * 3 + i) * 0.15, s.z);
        d.rotation.set(0, t * 3.2 + i * 0.7, 0);
        d.scale.setScalar(sc); d.updateMatrix();
        this.coinMesh.setMatrixAt(i, d.matrix);
        d.scale.setScalar(sc * 1.16); d.updateMatrix();
        this.coinOut.setMatrixAt(i, d.matrix);
      }
      this.coinMesh.instanceMatrix.needsUpdate = this.coinOut.instanceMatrix.needsUpdate = true;
      // boxes
      const bs = this.tr.boxSpots;
      for (let i = 0; i < bs.length; i++) {
        const s = bs[i], bt = r.boxT[i];
        let sc = 1;
        if (bt > 0) sc = bt < 0.35 ? pop(1 - bt / 0.35) : 0;
        d.position.set(s.x, s.y + Math.sin(t * 2.2 + i * 1.3) * 0.25, s.z);
        d.rotation.set(0.35, t * 1.4 + i, 0.2);
        d.scale.setScalar(sc); d.updateMatrix();
        this.boxMesh.setMatrixAt(i, d.matrix);
        d.scale.setScalar(sc * 1.1); d.updateMatrix();
        this.boxOut.setMatrixAt(i, d.matrix);
        this.boxMesh.setColorAt(i, this.col.setHSL((t * 0.25 + i * 0.13) % 1, 0.95, 0.6));
      }
      this.boxMesh.instanceMatrix.needsUpdate = this.boxOut.instanceMatrix.needsUpdate = true;
      if (this.boxMesh.instanceColor) this.boxMesh.instanceColor.needsUpdate = true;

      this.updateObjs(dt, t);
      this.updateKarts(dt, t, camera);
      this.updateRings(dt);
      this.updateWords(dt);
      this.updateFlyCoins(dt);
      this.updateParticles(dt);
    }

    updateObjs(dt, t) {
      const seen = this.seen;
      seen.clear();
      for (const o of this.race.objs) {
        let m = this.objMeshes.get(o.n);
        if (!m) {
          m = this.pool[o.t] && this.pool[o.t].pop();
          if (!m) m = this.makeObj(o.t);
          m.visible = true;
          m.userData.born = t;
          this.objMeshes.set(o.n, m);
        }
        seen.add(o.n);
        m.position.set(o.x, o.y, o.z);
        const age = t - m.userData.born;
        if (o.t === 'goo') {
          const s = Math.min(1, age * 5), w = Math.sin(t * 6 + o.n) * 0.08;
          m.scale.set(s * (1 + w), s * (1 - w), s * (1 + w));
          m.rotation.y = o.n;
        } else {
          m.rotation.y = this.tr.at(o.i).yaw;
          m.userData.spring.scale.z = 1 + Math.sin(t * 28) * 0.45;
          m.position.y += Math.abs(Math.sin(t * 14)) * 0.3;
          if (Math.random() < 0.5) this.spawn(o.x, o.y, o.z, 0, 0.5, 0, 0.3, 0.35, 0xffffff, 0, 0);
        }
      }
      for (const [n, m] of this.objMeshes) {
        if (seen.has(n)) continue;
        m.visible = false;
        (this.pool[m.userData.spring ? 'boing' : 'goo']).push(m);
        this.objMeshes.delete(n);
      }
    }

    updateKarts(dt, t, camera) {
      const r = this.race;
      for (let i = 0; i < r.karts.length; i++) {
        const k = r.karts[i], g = this.kfx[i];
        const show = k.respawnT <= 0;
        const small = k.shrinkT > 0 ? 0.55 : 1;
        const cy = k.y + 0.9 * g.size * small;
        // bubble shield (blinks in its last 1.5 s)
        const bub = show && k.shieldT > 0 && (k.shieldT > 1.5 || Math.floor(t * 10) % 2 === 0);
        g.bubble.visible = bub;
        if (bub) {
          const s = 2.1 * g.size * small, w = Math.sin(t * 9) * 0.05;
          g.bubble.position.set(k.x, cy, k.z);
          g.bubble.scale.set(s * (1 + w), s * (1 - w), s * (1 + w));
          g.bubble.rotation.y = t * 0.8;
        }
        // zap cloud + lightning over shrunk karts
        if (g.flash > 0) g.flash -= dt;
        const cl = show && (k.shrinkT > 0 || g.flash > 0);
        g.cloud.visible = cl;
        if (cl) {
          g.cloud.position.set(k.x, k.y + 2.9 + Math.sin(t * 3 + i) * 0.12, k.z);
          if (camera) g.cloud.rotation.y = Math.atan2(camera.position.x - k.x, camera.position.z - k.z);
          g.bolt.visible = g.flash > 0 || ((t * 9 + i * 0.37) % 1) < 0.22;
          g.bolt.scale.y = g.flash > 0 ? 1.1 : 0.9;
        }
        // magnet aura + coins of light pulled in
        const mg = show && k.magnetT > 0;
        g.magnet.visible = mg;
        if (mg) {
          const p = 1 + Math.sin(t * 8) * 0.12;
          g.magnet.position.set(k.x, k.y + 0.7, k.z);
          g.mr1.rotation.z = t * 4; g.mr1.scale.setScalar(p * g.size);
          g.mr2.rotation.z = -t * 6; g.mr2.scale.setScalar((1.6 - p * 0.6) * 0.72 * g.size);
          g.mag += dt * 18;
          while (g.mag >= 1) {
            g.mag -= 1;
            const a = Math.random() * PI * 2, R = 6 + Math.random() * 5;
            const ox = Math.cos(a) * R, oz = Math.sin(a) * R;
            this.spawn(k.x + ox, k.y + 1 + Math.random(), k.z + oz, -ox * 2.4 + k.vx, -0.5, -oz * 2.4 + k.vz, 0.4, 0.3, Math.random() < 0.5 ? 0xff2fd6 : 0xffe81a, 0, 0);
          }
        }
        // dizzy stars
        const st = show && (k.spinT > 0 || k.flipT > 0 || k.flatT > 0);
        g.stars.visible = st;
        if (st) {
          g.stars.position.set(k.x, k.y + 2.1 * g.size * (k.flatT > 0 ? 0.5 : small), k.z);
          g.stars.rotation.y = t * 7;
          for (const s of g.stars.children) { s.rotation.y = -t * 7; s.rotation.z = t * 5 + s.userData.ph; }
        }
        if (!show) continue;
        // boost smoke + turbo sparks, off-road dust
        const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
        if (k.boostT > 0) {
          g.smoke += dt * (k.turboT > 0 ? 40 : 20);
          while (g.smoke >= 1) {
            g.smoke -= 1;
            const bx = k.x - fx * 1.8 * g.size, bz = k.z - fz * 1.8 * g.size;
            this.spawn(bx, k.y + 0.6, bz, -fx * 3 + (Math.random() - 0.5) * 2, 1 + Math.random(), -fz * 3 + (Math.random() - 0.5) * 2, 0.55, 0.4, Math.random() < 0.5 ? 0xe8e8f0 : 0xbdbdcc, -2, 2.5, 2);
            if (k.turboT > 0) this.spawn(bx, k.y + 0.7, bz, -fx * 6 + (Math.random() - 0.5) * 3, 2 + Math.random() * 2, -fz * 6 + (Math.random() - 0.5) * 3, 0.35, 0.3, Math.random() < 0.5 ? 0xff4a1a : 0xffe81a, 8, 0);
          }
        } else g.smoke = 0;
        if (k.offroad && Math.abs(k.fs) > 8 && !(k.ghostT > 0)) {
          g.dust += dt * 12;
          while (g.dust >= 1) {
            g.dust -= 1;
            this.spawn(k.x - fx * 1.2, k.y + 0.3, k.z - fz * 1.2, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, 0.5, 0.45, 0xc8a878, 2, 1.8, 2);
          }
        }
        // tyre sparks: fast + turning hard on the road (blue-white, orange while boosting)
        const tight = Math.abs(k.steerVis || 0);
        if (k.grounded && !k.offroad && k.fs > 22 && tight > 0.55 && !(k.ghostT > 0)) {
          g.spark = (g.spark || 0) + dt * (tight - 0.4) * 60;
          const side = k.steerVis > 0 ? -1 : 1, rx = fz, rz = -fx; // outer wheels
          while (g.spark >= 1) {
            g.spark -= 1;
            const wx = k.x + rx * side * 0.95 * g.size - fx * 1.1 * g.size, wz = k.z + rz * side * 0.95 * g.size - fz * 1.1 * g.size;
            const c = k.boostT > 0 ? (Math.random() < 0.5 ? 0xffa21a : 0xffe81a) : (Math.random() < 0.5 ? 0x9ae8ff : 0xffffff);
            this.spawn(wx, k.y + 0.15, wz, -fx * 4 + rx * side * 3 + (Math.random() - 0.5) * 2, 2 + Math.random() * 2.5, -fz * 4 + rz * side * 3 + (Math.random() - 0.5) * 2, 0.25, 0.16, c, 14, 0);
          }
        } else g.spark = 0;
        // ghost trail
        if (k.ghostT > 0 && Math.random() < 0.4) this.spawn(k.x, k.y + 1, k.z, 0, 0.6, 0, 0.5, 0.5, 0xf0f4ff, -1, 1.5);
      }
    }

    updateRings(dt) {
      for (const m of this.rings) {
        const u = m.userData;
        if (u.t === -1 && !m.visible) continue;
        u.t += dt;
        if (u.t < 0) continue;
        const f = u.t / 0.5;
        if (f >= 1) { m.visible = false; u.t = -1; continue; }
        m.visible = true;
        const R = 1 + f * (LK.Powers.T.honkR - 1);
        m.scale.set(R, 1, R);
        m.material.opacity = 0.9 * (1 - f);
      }
    }

    updateFlyCoins(dt) {
      const f = this.f, d = this.d, karts = this.race.karts;
      let any = false;
      for (let i = 0; i < FN; i++) {
        if (!this.fAlive[i]) continue;
        any = true;
        f.t[i] += dt;
        const e = f.t[i] / f.dur[i];
        let sc = 1;
        if (e >= 1) {
          this.fAlive[i] = 0; sc = 0;
          if (f.tgt[i] >= 0) { const k = karts[f.tgt[i]]; if (k) this.burst(k.x, k.y + 1.2, k.z, 4, 4, [0xffe81a, 0xffffff], 0.3, 0.35, 0); }
        } else if (f.tgt[i] >= 0) {
          const k = karts[f.tgt[i]];
          const tx = k ? k.x : f.sx[i], ty = k ? k.y + 1.2 : f.sy[i], tz = k ? k.z : f.sz[i];
          f.x[i] = f.sx[i] + (tx - f.sx[i]) * e;
          f.y[i] = f.sy[i] + (ty - f.sy[i]) * e + Math.sin(e * PI) * 1.5;
          f.z[i] = f.sz[i] + (tz - f.sz[i]) * e;
          sc = 1 - e * 0.5;
        } else {
          f.vy[i] -= 26 * dt;
          f.x[i] += f.vx[i] * dt; f.y[i] += f.vy[i] * dt; f.z[i] += f.vz[i] * dt;
          sc = e > 0.75 ? (1 - e) * 4 : 1;
        }
        d.position.set(f.x[i], f.y[i], f.z[i]);
        d.rotation.set(0, f.t[i] * 14, 0);
        d.scale.setScalar(sc * 0.9); d.updateMatrix();
        this.fMesh.setMatrixAt(i, d.matrix);
      }
      if (any) this.fMesh.instanceMatrix.needsUpdate = true;
    }

    updateParticles(dt) {
      const p = this.p, d = this.d;
      let any = false;
      for (let i = 0; i < PN; i++) {
        if (!this.pAlive[i]) continue;
        any = true;
        p.life[i] -= dt;
        if (p.life[i] <= 0) {
          this.pAlive[i] = 0;
          d.scale.setScalar(0); d.updateMatrix();
          this.pMesh.setMatrixAt(i, d.matrix);
          continue;
        }
        const dr = Math.exp(-p.drag[i] * dt);
        p.vx[i] *= dr; p.vz[i] *= dr;
        p.vy[i] = p.vy[i] * dr - p.grav[i] * dt;
        p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.z[i] += p.vz[i] * dt;
        const f = p.life[i] / p.max[i];
        const s = p.size[i] * (1 + (1 - f) * p.grow[i]) * Math.min(1, f * 3);
        d.position.set(p.x[i], p.y[i], p.z[i]);
        d.rotation.set(p.spin[i] + f * 4, p.spin[i] * 2, 0);
        d.scale.setScalar(s * 2.5); d.updateMatrix();
        this.pMesh.setMatrixAt(i, d.matrix);
      }
      d.scale.setScalar(1); d.rotation.set(0, 0, 0);
      if (any) this.pMesh.instanceMatrix.needsUpdate = true;
      if (this.pColDirty && this.pMesh.instanceColor) { this.pMesh.instanceColor.needsUpdate = true; this.pColDirty = false; }
    }

    dispose() { if (this.root.parent) this.root.parent.remove(this.root); }
  }

  // springy pop-in 0..1 -> overshoots a bit
  function pop(x) { return x <= 0 ? 0 : x >= 1 ? 1 : 1 + Math.sin(x * PI) * 0.35 - (1 - x) * 0.2; }

  // "BONK!" on a jagged starburst (cached per word + colour)
  const wordTex = new Map();
  function wordTexture(text, color) {
    const key = text + color;
    if (wordTex.has(key)) return wordTex.get(key);
    const S = 256, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const spikes = 11, cx = S / 2, cy = S / 2;
    g.beginPath();
    for (let i = 0; i <= spikes * 2; i++) {
      const a = (i / (spikes * 2)) * PI * 2 - PI / 2, r = i % 2 ? S * 0.3 : S * (0.44 + (i % 4 === 0 ? 0.04 : 0));
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.78);
    }
    g.closePath();
    g.fillStyle = color; g.fill();
    g.lineWidth = 10; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.stroke();
    const fs = Math.min(76, Math.floor((S * 0.95) / Math.max(3, text.length) * 1.35));
    g.font = `${fs}px Bungee, Impact, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = fs * 0.22; g.strokeStyle = '#111'; g.strokeText(text, cx, cy + 4);
    g.fillStyle = '#fff'; g.fillText(text, cx, cy + 4);
    const tex = new THREE.CanvasTexture(c);
    wordTex.set(key, tex);
    return tex;
  }

  // Ghost look: every mesh of the kart model gets one translucent pale material, ink outlines hidden.
  FX.setGhost = function (model, on) {
    mats();
    const ud = model.userData;
    if (!!ud.ghostOn === on) return;
    ud.ghostOn = on;
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (on) {
        o.userData.mat0 = o.material;
        if (o.material === M.outline) o.visible = false;
        else o.material = M.ghost;
      } else if (o.userData.mat0) {
        o.material = o.userData.mat0;
        if (o.material === M.outline) o.visible = true;
      }
    });
  };

  LK.FX = FX;
})(window.LK);

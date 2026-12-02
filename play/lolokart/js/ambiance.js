// Shared scenery "ambiances", borrowed from the first tracks so new layouts can reuse them:
//   scenery(ctx) { LK.ambiance.meadow(ctx); }     meadow (Sunny Circuit), candy (Candy Canyon),
//                                                 volcano (Volcano Vault), frost (Frosty Peaks)
// Everything is placed relative to the road (ctx.scatter / ctx.along / ctx.free), so it fits any layout.
// Browser + Node (ground-check): nothing here touches the DOM at load time.
'use strict';
(function (LK) {
  const box = (ctx) => {
    const B = ctx.track.bounds;
    return { cx: (B.x0 + B.x1) / 2, cz: (B.z0 + B.z1) / 2, r: Math.max(B.x1 - B.x0, B.z1 - B.z0) / 2, groundY: ctx.theme.groundY || 0 };
  };
  const ring = (ctx, n, extra, fn) => {
    const b = box(ctx);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ctx.rand(-0.1, 0.1), d = b.r + extra + ctx.rand(0, 120);
      fn(b.cx + Math.cos(a) * d, b.cz + Math.sin(a) * d, i, b);
    }
  };
  // n spots on the ground, clear of the road, inside and around the loop
  const spots = (ctx, n, margin, fn) => ctx.scatter(n, 0, box(ctx).r + 120, margin, fn);
  const clouds = (ctx, n, color) => {
    const b = box(ctx);
    for (let i = 0; i < n; i++) {
      const c = ctx.cloud(b.cx + ctx.rand(-500, 500), ctx.rand(75, 140), b.cz + ctx.rand(-500, 500), ctx.rand(4, 8), color);
      const x0 = c.position.x - b.cx, sp = ctx.rand(2, 5);
      ctx.onTick((t) => { c.position.x = b.cx + ((x0 + t * sp + 600) % 1200) - 600; });
    }
  };
  const bob = (ctx, obj, y, amp, speed, ph) => ctx.onTick((t) => { obj.position.y = y + Math.abs(Math.sin(t * speed + ph)) * amp; });
  const group = (ctx, x, y, z, parts) => {
    const g = new ctx.THREE.Group();
    for (const p of parts) {
      const m = new ctx.THREE.Mesh(p[0], ctx.toon(p[1], p[5]));
      m.position.set(p[2] || 0, p[3] || 0, p[4] || 0);
      g.add(m);
    }
    g.position.set(x, y, z);
    ctx.add(g);
    return g;
  };
  // a few landmarks well clear of the road
  const landmarks = (ctx, n, margin, fn) => {
    let k = 0;
    ctx.scatter(n, 0, box(ctx).r + 40, margin, (x, z) => fn(x, z, k++, box(ctx).groundY));
  };

  const A = {
    meadow(ctx) {
      const { THREE, rand } = ctx;
      const trees = [];
      spots(ctx, 260, 9, (x, z) => trees.push({ x, z, s: rand(0.8, 1.6) }));
      ctx.trees(trees.filter((t, i) => i % 2), 'round');
      ctx.trees(trees.filter((t, i) => !(i % 2)), 'pine', { crown: [0x1f8a3a, 0x2fa84a] });
      const flowers = [];
      spots(ctx, 340, 3, (x, z) => flowers.push({ x, y: 0.5, z, s: rand(0.7, 1.4), color: [0xff3b3b, 0xffe81a, 0xffffff, 0xff6fd2, 0x9b5cff][Math.floor(rand(0, 5))] }));
      ctx.instanced(new THREE.IcosahedronGeometry(0.6, 0), ctx.toon(0xffffff), flowers);
      const posts = [];
      ctx.along(9, 2.5, (x, z, s) => { if (s.y < 6) posts.push({ x, y: 0.8, z, ry: s.yaw, color: 0x9a6a3a }); });
      ctx.instanced(new THREE.BoxGeometry(0.4, 1.6, 0.4), ctx.toon(0xffffff), posts);
      // red barns and hay stacks
      landmarks(ctx, 4, 22, (x, z, k, gy) => {
        const g = group(ctx, x, gy, z, [
          [new THREE.BoxGeometry(14, 8, 10), 0xd8342a, 0, 4],
          [new THREE.ConeGeometry(10, 5, 4), 0x5a3a2a, 0, 10.5],
          [new THREE.BoxGeometry(3, 4, 0.5), 0xffffff, 0, 2, 5.1],
        ]);
        g.rotation.y = rand(0, 6);
      });
      // bouncing sheep in the fields
      const body = new THREE.SphereGeometry(1.3, 10, 8), head = new THREE.SphereGeometry(0.55, 8, 6);
      landmarks(ctx, 14, 6, (x, z, k, gy) => {
        const g = group(ctx, x, gy + 1.3, z, [[body, 0xffffff], [head, 0x222222, 1.6, 0.5]]);
        g.rotation.y = rand(0, 6);
        bob(ctx, g, gy + 1.3, 0.9, rand(4, 7), rand(0, 6));
      });
      ring(ctx, 16, 260, (x, z, i) => ctx.mountain(x, z, rand(60, 120), rand(45, 110), [0x4fae5a, 0x3e9a4f, 0x6fc06a][i % 3]));
      clouds(ctx, 14);
      const b = box(ctx);
      const sun = new THREE.Mesh(new THREE.CircleGeometry(30, 24), new THREE.MeshBasicMaterial({ color: 0xffe81a, fog: false }));
      sun.position.set(b.cx + 300, 260, b.cz + 600);
      sun.lookAt(b.cx, 0, b.cz);
      ctx.add(sun);
    },

    candy(ctx) {
      const { THREE, rand } = ctx;
      const lolly = [];
      spots(ctx, 120, 9, (x, z) => lolly.push({ x, z, y: -1, s: rand(0.9, 2) }));
      ctx.trees(lolly, 'lolly', { trunk: 0xffffff, crown: [0xff2f6a, 0x2fd3ff, 0xffd21a, 0x7dff2f, 0x9b5cff] });
      const canes = [];
      ctx.along(14, 3, (x, z, s, side) => { if (s.y < 8) canes.push({ x, y: 1.4, z, color: (canes.length + side) % 2 ? 0xff2f6a : 0xffffff }); });
      ctx.instanced(new THREE.CylinderGeometry(0.45, 0.45, 4.8, 8), ctx.toon(0xffffff), canes);
      const drop = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      landmarks(ctx, 24, 9, (x, z, k, gy) => {
        const g = group(ctx, x, gy, z, [[drop, [0x2fd37a, 0xff6fc8, 0xffa21a, 0x2fd3ff][k % 4]]]);
        const s = rand(2.5, 5);
        g.scale.set(s, s * 1.3, s);
        const ph = rand(0, 6);
        ctx.onTick((t) => { const q = 1 + Math.sin(t * 3 + ph) * 0.08; g.scale.set(s / q, s * 1.3 * q, s / q); });
      });
      // giant spinning lollipops
      landmarks(ctx, 5, 26, (x, z, k, gy) => {
        group(ctx, x, gy, z, [[new THREE.CylinderGeometry(1, 1, 30, 8), 0xffffff, 0, 15]]);
        const head = group(ctx, x, gy + 33, z, [
          [new THREE.TorusGeometry(7, 2.6, 10, 30), [0xff2f6a, 0x2fd3ff, 0xffd21a][k % 3]],
          [new THREE.SphereGeometry(4.5, 16, 12), 0xffffff],
        ]);
        ctx.onTick((t) => { head.rotation.y = t * 0.5 + k; head.rotation.z = t * 0.8; });
      });
      ring(ctx, 18, 240, (x, z, i) => {
        const h = rand(30, 80);
        ctx.mountain(x, z, rand(30, 70), h, [0xd88a3a, 0xff9ac8, 0xf2c27a][i % 3], -1);
        ctx.mountain(x, z, 14, h * 0.28, 0xfff0f8, h * 0.74);
      });
      clouds(ctx, 14, 0xffd0ec);
    },

    volcano(ctx) {
      const { THREE, rand } = ctx;
      const rocks = [];
      spots(ctx, 130, 7, (x, z) => {
        const s = rand(1, 3.6), sy = s * rand(1.4, 3);
        rocks.push({ x, y: sy * 2.5 - 0.5, z, sv: [s, sy, s], ry: rand(0, 6), color: [0x2a1a18, 0x3a2420, 0x1a1010][rocks.length % 3] });
      });
      ctx.instanced(new THREE.ConeGeometry(2, 5, 5), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), rocks);
      const bubMat = new THREE.MeshBasicMaterial({ color: 0xffd040 });
      const bubbles = [];
      spots(ctx, 50, 4, (x, z) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), bubMat);
        m.position.set(x, -2, z);
        ctx.add(m);
        bubbles.push({ m, ph: rand(0, 3) });
      });
      ctx.onTick((t) => bubbles.forEach(({ m, ph }) => {
        const f = (t * 0.6 + ph) % 3;
        m.position.y = f < 1 ? -0.6 + Math.sin(f * Math.PI) * 1.4 : -3;
        m.scale.setScalar(f < 1 ? 0.6 + f : 1);
      }));
      // smoking cones close by
      landmarks(ctx, 4, 48, (x, z) => {
        ctx.mountain(x, z, 34, 46, 0x3a2420, 0);
        const puff = [];
        for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), ctx.toon(0x555555)); ctx.add(p); puff.push(p); }
        ctx.onTick((t) => puff.forEach((p, i) => {
          const f = (t * 0.12 + i / puff.length) % 1;
          p.position.set(x + f * 10, 46 + f * 55, z);
          p.scale.setScalar(0.5 + f * 2.5);
        }));
      });
      ring(ctx, 28, 220, (x, z, i) => ctx.mountain(x, z, rand(25, 60), rand(40, 150), [0x2a1a18, 0x3a2420, 0x1a1010][i % 3], 0));
    },

    frost(ctx) {
      const { THREE, rand } = ctx;
      const gy = box(ctx).groundY;
      const pines = [];
      spots(ctx, 240, 9, (x, z) => pines.push({ x, z, y: gy, s: rand(0.8, 1.8) }));
      ctx.trees(pines, 'pine', { crown: [0x1f6a5a, 0x2f8a7a, 0xdff4ff] });
      const ice = [];
      spots(ctx, 70, 6, (x, z) => ice.push({ x, y: gy + 0.8, z, s: rand(1, 2.6), ry: rand(0, 6), color: [0x9fe8ff, 0xd8f6ff, 0x6ac8f8][ice.length % 3] }));
      ctx.instanced(new THREE.OctahedronGeometry(1.4, 0), ctx.toon(0xffffff), ice);
      // igloos
      landmarks(ctx, 6, 14, (x, z, k) => {
        const g = group(ctx, x, gy, z, [
          [new THREE.SphereGeometry(5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xf4faff],
          [new THREE.BoxGeometry(3.4, 2.6, 3), 0xd8ecff, 0, 1.3, 5],
          [new THREE.BoxGeometry(1.8, 1.8, 0.4), 0x23456a, 0, 0.9, 6.6],
        ]);
        g.rotation.y = k * 1.4;
      });
      ring(ctx, 18, 230, (x, z, i) => {
        const r = rand(50, 100), h = rand(60, 140);
        ctx.mountain(x, z, r, h, [0x7a9ac8, 0x5a7ab0, 0x9ab8e0][i % 3], gy);
        ctx.mountain(x, z, r * 0.36, h * 0.36, 0xffffff, gy + h * 0.66);
      });
      // falling snow
      const b = box(ctx), flakes = [];
      for (let i = 0; i < 260; i++) flakes.push({ x: b.cx + rand(-b.r, b.r), y: rand(0, 70), z: b.cz + rand(-b.r, b.r), s: rand(0.5, 1.2) });
      const sm = ctx.instanced(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }), flakes);
      const o = new THREE.Object3D();
      if (sm) ctx.onTick((t) => {
        flakes.forEach((f, k) => {
          o.position.set(f.x + Math.sin(t + k) * 1.5, (((f.y - t * 5) % 70) + 70) % 70 + gy, f.z);
          o.scale.setScalar(f.s);
          o.updateMatrix();
          sm.setMatrixAt(k, o.matrix);
        });
        sm.instanceMatrix.needsUpdate = true;
      });
      clouds(ctx, 10, 0xe8f4ff);
    },
  };
  LK.ambiance = A;
})(window.LK);

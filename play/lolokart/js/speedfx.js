// Feeling of speed + screen hit feedback for the local kart. Browser only (never loaded in Node / on the server).
//   const sp = new LK.SpeedFX(scene);  sp.update(dt, t, kart, maxSpeed, camera) after the camera is placed;
//   sp.flash(color, strength) white/coloured screen flash on a hit;  sp.dispose()
// - cartoon speed lines: a 2D overlay drawn radially from the screen centre above ~70% of top speed, much stronger
//   while boosting, with a warm vignette on boost;
// - wind streaks: thin white lines in 3D around the kart that rush past (real parallax, they stay still in the world);
// - camera rumble at top speed (added on top of main.js's chase camera).
'use strict';
(function (LK) {
  const NS = 46; // wind streaks

  class SpeedFX {
    constructor(scene) {
      // 2D overlay (under the HUD, over the 3D view)
      const c = document.createElement('canvas');
      c.id = 'speedLines';
      c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
      const game = document.getElementById('game');
      (game && game.parentNode ? game.parentNode : document.body).insertBefore(c, game ? game.nextSibling : null);
      this.cv = c; this.g = c.getContext('2d');
      this.lines = []; this.reroll = 0;
      this.flashT = 0; this.flashMax = 0.0001; this.flashCol = '255,255,255'; this.flashStr = 0;
      this.level = 0; this.boostLvl = 0;

      // 3D wind streaks: kart-local positions, drawn as one instanced mesh
      const geo = new THREE.BoxGeometry(0.05, 0.05, 1);
      this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
      this.mesh = new THREE.InstancedMesh(geo, this.mat, NS);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false;
      this.mesh.visible = false;
      scene.add(this.mesh);
      this.s = [];
      for (let i = 0; i < NS; i++) this.s.push(this.newStreak({}, true));
      this.d = new THREE.Object3D();
    }

    newStreak(o, anywhere) {
      const a = Math.random() * Math.PI * 2, r = 2.6 + Math.random() * 6;
      o.x = Math.cos(a) * r;
      o.y = 0.6 + Math.abs(Math.sin(a)) * r * 0.7 + Math.random() * 1.5; // mostly beside and above, not under the road
      o.z = anywhere ? -12 + Math.random() * 60 : 34 + Math.random() * 16;
      o.len = 0.6 + Math.random() * 0.8;
      return o;
    }

    flash(color, strength) {
      this.flashCol = color || '255,255,255';
      this.flashStr = Math.min(0.85, strength == null ? 0.5 : strength);
      this.flashT = this.flashMax = 0.16 + this.flashStr * 0.15;
    }

    update(dt, t, k, maxSpeed, camera) {
      const sp = Math.max(0, k.fs || 0);
      const boost = k.boostT > 0 ? (k.turboT > 0 ? 1 : 0.7) : 0;
      const raw = LK.clamp((sp / maxSpeed - 0.7) / 0.3, 0, 1);
      const target = k.respawnT > 0 || !k.grounded && k.airTime > 0.6 ? raw * 0.4 : Math.max(raw * 0.75, boost * Math.min(1, sp / 18));
      this.level = LK.damp(this.level, target, target > this.level ? 8 : 4, dt);
      this.boostLvl = LK.damp(this.boostLvl, boost, boost > this.boostLvl ? 10 : 3, dt);

      // ---- camera rumble (fast and small, only near top speed / boosting)
      if (camera && this.level > 0.05) {
        const a = this.level * (0.025 + this.boostLvl * 0.04);
        camera.position.y += Math.sin(t * 61) * a;
        camera.position.x += Math.sin(t * 47 + 1.3) * a * 0.6;
      }

      // ---- 3D streaks
      const vis = this.level > 0.03;
      this.mesh.visible = vis;
      if (vis) {
        const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), rx = fz, rz = -fx;
        const d = this.d, stretch = 1.2 + sp * 0.09 + this.boostLvl * 2.5;
        for (let i = 0; i < NS; i++) {
          const s = this.s[i];
          s.z -= sp * dt;
          if (s.z < -14) this.newStreak(s, false);
          d.position.set(k.x + rx * s.x + fx * s.z, k.y + s.y, k.z + rz * s.x + fz * s.z);
          d.rotation.set(0, k.yaw, 0);
          d.scale.set(1, 1, s.len * stretch);
          d.updateMatrix();
          this.mesh.setMatrixAt(i, d.matrix);
        }
        this.mesh.instanceMatrix.needsUpdate = true;
        this.mat.opacity = Math.min(0.75, this.level * 0.7);
      }

      // ---- 2D overlay: speed lines + boost vignette + hit flash
      const cv = this.cv, g = this.g;
      const W = innerWidth, H = innerHeight;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      if (this.flashT > 0) this.flashT -= dt;
      const lines = this.level > 0.08, fl = this.flashT > 0;
      if (!lines && !fl && !this.drawn) return;
      g.clearRect(0, 0, W, H);
      this.drawn = false;
      if (lines) {
        this.drawn = true;
        const cx = W / 2, cy = H * 0.52, R = Math.hypot(W, H) * 0.6;
        this.reroll -= dt;
        if (this.reroll <= 0) { // new random lines ~25 times a second: the classic flicker
          this.reroll = 0.04;
          const n = 18 + Math.round(this.level * 34);
          this.lines.length = 0;
          for (let i = 0; i < n; i++) this.lines.push([Math.random() * Math.PI * 2, 0.55 + Math.random() * 0.35, 1 + Math.random() * 3]);
        }
        const inner = 0.62 - this.level * 0.18 - this.boostLvl * 0.08; // lines reach further in when faster
        g.lineCap = 'round';
        for (const [a, f, w] of this.lines) {
          const r0 = R * Math.max(inner, f - 0.1), r1 = R * 1.05;
          const ca = Math.cos(a), sa = Math.sin(a);
          g.strokeStyle = `rgba(255,255,255,${(0.25 + this.level * 0.45).toFixed(3)})`;
          g.lineWidth = w * (1 + this.boostLvl);
          g.beginPath(); g.moveTo(cx + ca * r0, cy + sa * r0 * 0.8); g.lineTo(cx + ca * r1, cy + sa * r1 * 0.8); g.stroke();
        }
        if (this.boostLvl > 0.02) {
          const grd = g.createRadialGradient(cx, cy, R * 0.35, cx, cy, R);
          grd.addColorStop(0, 'rgba(255,140,30,0)');
          grd.addColorStop(1, `rgba(255,120,20,${(this.boostLvl * 0.35).toFixed(3)})`);
          g.fillStyle = grd; g.fillRect(0, 0, W, H);
        }
      }
      if (fl) {
        this.drawn = true;
        const f = this.flashT / this.flashMax;
        g.fillStyle = `rgba(${this.flashCol},${(f * f * this.flashStr).toFixed(3)})`;
        g.fillRect(0, 0, W, H);
      }
    }

    dispose() {
      if (this.cv.parentNode) this.cv.parentNode.removeChild(this.cv);
      if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    }
  }
  LK.SpeedFX = SpeedFX;
})(window.LK);

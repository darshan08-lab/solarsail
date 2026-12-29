/* ==========================================================================
   Solar Sail — High-DPI HTML5 Canvas Rendering System
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});
  const C = SS.CONFIG;
  const U = SS.Utils;

  class Renderer {
    constructor(canvas, assets) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.assets = assets;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;

      this.camX = 0;
      this.camY = 0;
      this.shakeMag = 0;
      this.time = 0;

      // Multi-layer parallax starfield generated once
      this.starfield = this._buildStarfield(240);
      this.galaxies = this._buildGalaxies();
      this.distantPlanets = this._buildDistantPlanets();
      this.showPrediction = true;
      this.resize();
    }

    _buildDistantPlanets() {
      return [
        { x: 0.14, y: 0.72, r: 34, parallax: 0.05, c1: '#64748b', c2: '#1e293b', rim: 'rgba(255, 214, 128, 0.35)', ringed: false },
        { x: 0.86, y: 0.34, r: 52, parallax: 0.06, c1: '#7dd3fc', c2: '#172554', rim: 'rgba(128, 255, 219, 0.32)', ringed: true },
        { x: 0.72, y: 0.86, r: 24, parallax: 0.04, c1: '#fca5a5', c2: '#450a0a', rim: 'rgba(255, 190, 120, 0.28)', ringed: false }
      ];
    }

    _buildGalaxies() {
      return [
        { x: 0.16, y: 0.22, rx: 95, ry: 34, angle: -0.38, hue: 'rgba(130, 170, 255, 0.16)', core: 'rgba(220, 235, 255, 0.26)' },
        { x: 0.84, y: 0.19, rx: 72, ry: 24, angle: 0.44, hue: 'rgba(180, 130, 255, 0.14)', core: 'rgba(255, 225, 200, 0.24)' },
        { x: 0.78, y: 0.80, rx: 110, ry: 38, angle: -0.22, hue: 'rgba(76, 201, 240, 0.11)', core: 'rgba(200, 250, 255, 0.20)' },
        { x: 0.20, y: 0.82, rx: 62, ry: 22, angle: 0.62, hue: 'rgba(255, 190, 110, 0.10)', core: 'rgba(255, 240, 200, 0.20)' }
      ];
    }

    _buildStarfield(count) {
      const rng = U.createRng(40499);
      const stars = [];
      const tints = ['#eef4ff', '#d6e6ff', '#fff4d6', '#cceeff', '#ffe5d9'];
      for (let i = 0; i < count; i += 1) {
        const layer = i % 3; // 0 = far, 1 = mid, 2 = near
        stars.push({
          x: rng() * 2400 - 1200,
          y: rng() * 1800 - 900,
          r: layer === 0 ? rng() * 0.9 + 0.5 : layer === 1 ? rng() * 1.2 + 0.8 : rng() * 1.7 + 1.0,
          parallax: layer === 0 ? 0.08 : layer === 1 ? 0.16 : 0.28,
          alpha: rng() * 0.45 + 0.35,
          twinkleSpeed: rng() * 2.2 + 0.6,
          twinkleOffset: rng() * Math.PI * 2,
          color: tints[Math.floor(rng() * tints.length)]
        });
      }
      return stars;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, Math.round(rect.width || window.innerWidth));
      this.height = Math.max(240, Math.round(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    addShake(amount) {
      this.shakeMag = Math.min(20, this.shakeMag + amount);
    }

    updateCamera(targetX, targetY, dt, snap) {
      if (snap) {
        this.camX = targetX;
        this.camY = targetY;
      } else {
        const t = 1 - Math.exp(-C.CAMERA_LERP * dt);
        this.camX = U.lerp(this.camX, targetX, t);
        this.camY = U.lerp(this.camY, targetY, t);
      }
      this.shakeMag *= Math.exp(-10 * dt);
      if (this.shakeMag < 0.15) this.shakeMag = 0;
    }

    render(world, craft, state) {
      this.time = performance.now() * 0.001;
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      // 1. Deep space backdrop
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bgGrad.addColorStop(0, '#0e1934');
      bgGrad.addColorStop(0.55, '#070d1f');
      bgGrad.addColorStop(1, '#040712');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle sector nebula glow
      if (world && world.sector.nebulaTint) {
        const neb = ctx.createRadialGradient(
          w * 0.5 - this.camX * 0.1,
          h * 0.5 - this.camY * 0.1,
          60,
          w * 0.5 - this.camX * 0.1,
          h * 0.5 - this.camY * 0.1,
          Math.max(w, h) * 0.65
        );
        neb.addColorStop(0, world.sector.nebulaTint);
        neb.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = neb;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Distant Galaxies, Parallax Starfield & Distant Planets
      this._drawGalaxies(ctx, w, h);
      this._drawStarfield(ctx, w, h);
      this._drawDistantPlanets(ctx, w, h);

      if (!world) return;

      // Camera shake offset
      const sx = this.shakeMag > 0 ? (Math.random() * 2 - 1) * this.shakeMag : 0;
      const sy = this.shakeMag > 0 ? (Math.random() * 2 - 1) * this.shakeMag : 0;

      ctx.save();
      ctx.translate(Math.round(w * 0.5 - this.camX + sx), Math.round(h * 0.5 - this.camY + sy));

      // 3. Soft Heliopause Sector Boundary
      this._drawBoundary(ctx, world.sector.worldRadius);

      // 4. Streaming Solar Wind Motes
      this._drawSolarMotes(ctx, world);

      // 5. Gravitational Well Guides (subtle orbital arcs)
      this._drawGravityRings(ctx, world);

      // 6. Active Solar Flares
      this._drawFlares(ctx, world);

      // 7. Stars (with corona + warning ring)
      this._drawStars(ctx, world);

      // 8. Ringed Planets
      this._drawPlanets(ctx, world);

      // 9. Warp Gate
      this._drawGate(ctx, world.gate);

      // 10. Energy Relays
      this._drawRelays(ctx, world.relays);

      // 11. Photon Orbs
      this._drawOrbs(ctx, world.orbs);

      // 12. Asteroids & Space Debris
      this._drawAsteroids(ctx, world.asteroids);
      this._drawDebris(ctx, world.debris);

      // 13. Player Craft (trajectory prediction, trail, force vector, hull + sail)
      if (craft) {
        if (this.showPrediction && (state === 'playing' || state === 'paused')) {
          this._drawPrediction(ctx, craft);
        }
        this._drawTrail(ctx, craft);
        if (state === 'playing') {
          this._drawThrustVector(ctx, craft);
        }
        this._drawCraft(ctx, craft);
      }

      // 14. Particles & Floating Score Text
      this._drawParticles(ctx, world.particles);
      this._drawFloatingTexts(ctx, world.floatingTexts);

      ctx.restore();

      // 15. Screen-space Navigation Compass & Mini-radar (only during active play)
      if (craft && (state === 'playing' || state === 'paused')) {
        this._drawCompassArrows(ctx, world, craft, w, h);
        this._drawRadar(ctx, world, craft, w, h);
      }
    }

    _drawGalaxies(ctx, w, h) {
      ctx.save();
      for (let i = 0; i < this.galaxies.length; i += 1) {
        const g = this.galaxies[i];
        const gx = w * g.x - ((this.camX * 0.03) % 80);
        const gy = h * g.y - ((this.camY * 0.03) % 60);

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(g.angle + Math.sin(this.time * 0.08 + i) * 0.02);

        // Outer spiral disk haze
        ctx.scale(1, g.ry / g.rx);
        const disk = ctx.createRadialGradient(0, 0, 2, 0, 0, g.rx);
        disk.addColorStop(0, g.core);
        disk.addColorStop(0.28, g.hue);
        disk.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = disk;
        ctx.beginPath();
        ctx.arc(0, 0, g.rx, 0, Math.PI * 2);
        ctx.fill();

        // Subtle luminous spiral arms
        ctx.strokeStyle = g.core;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 2.4;
        for (let arm = 0; arm < 2; arm += 1) {
          ctx.beginPath();
          for (let s = 0; s < 22; s += 1) {
            const t = s / 21;
            const ang = arm * Math.PI + t * Math.PI * 2.1 + this.time * 0.02;
            const rad = t * g.rx * 0.82;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    _drawStarfield(ctx, w, h) {
      for (let i = 0; i < this.starfield.length; i += 1) {
        const s = this.starfield[i];
        let x = (s.x - this.camX * s.parallax) % (w + 120);
        let y = (s.y - this.camY * s.parallax) % (h + 120);
        if (x < -60) x += w + 120;
        if (y < -60) y += h + 120;
        const twinkle = 0.72 + 0.28 * Math.sin(this.time * s.twinkleSpeed + s.twinkleOffset);
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle cross-flare on the brightest foreground stars
        if (s.r > 2.25) {
          const flare = s.r * 2.8 * twinkle;
          ctx.globalAlpha = s.alpha * 0.28 * twinkle;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(x - flare, y);
          ctx.lineTo(x + flare, y);
          ctx.moveTo(x, y - flare);
          ctx.lineTo(x, y + flare);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    _drawDistantPlanets(ctx, w, h) {
      ctx.save();
      for (let i = 0; i < this.distantPlanets.length; i += 1) {
        const p = this.distantPlanets[i];
        let x = (w * p.x - this.camX * p.parallax) % (w + 200);
        let y = (h * p.y - this.camY * p.parallax) % (h + 200);
        if (x < -100) x += w + 200;
        if (y < -100) y += h + 200;

        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = 0.55;

        if (p.ringed) {
          ctx.save();
          ctx.rotate(-0.26);
          ctx.strokeStyle = 'rgba(200, 230, 255, 0.26)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.9, p.r * 0.36, 0, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const g = ctx.createRadialGradient(-p.r * 0.32, -p.r * 0.32, p.r * 0.1, 0, 0, p.r);
        g.addColorStop(0, p.c1);
        g.addColorStop(0.58, p.c2);
        g.addColorStop(1, '#040712');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();

        // Atmospheric crescent rim highlight
        ctx.strokeStyle = p.rim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r - 0.5, -Math.PI * 0.9, -Math.PI * 0.15);
        ctx.stroke();

        if (p.ringed) {
          ctx.save();
          ctx.rotate(-0.26);
          ctx.strokeStyle = 'rgba(220, 238, 255, 0.38)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.9, p.r * 0.36, 0, 0, Math.PI);
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      }
      ctx.restore();
    }

    _drawBoundary(ctx, r) {
      ctx.save();
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.22)';
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(255, 209, 102, 0.08)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawGravityRings(ctx, world) {
      ctx.save();
      ctx.lineWidth = 1;
      for (const s of world.stars) {
        // Skim zone ring (perihelion charge lane)
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.18)';
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.skimRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Soft orbital guide rings
        ctx.strokeStyle = 'rgba(255, 220, 140, 0.06)';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.skimRadius + 150, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const p of world.planets) {
        // Dangerous outer atmospheric/radiation zone ring
        ctx.strokeStyle = 'rgba(255, 92, 119, 0.24)';
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 1.9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(76, 201, 240, 0.14)';
        ctx.setLineDash([5, 9]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 95, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    _drawSolarMotes(ctx, world) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < world.motes.length; i += 1) {
        const m = world.motes[i];
        const star = world.stars[m.starIndex];
        const cos = Math.cos(m.angle);
        const sin = Math.sin(m.angle);
        const x1 = star.x + cos * m.dist;
        const y1 = star.y + sin * m.dist;
        const x2 = x1 + cos * m.len;
        const y2 = y1 + sin * m.len;
        const fade = U.clamp(1 - m.dist / world.sector.worldRadius, 0, 1);

        ctx.strokeStyle = star.midColor;
        ctx.globalAlpha = m.alpha * fade;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawStars(ctx, world) {
      for (const s of world.stars) {
        const pulse = 1 + Math.sin(this.time * 2.4 + s.x * 0.01) * 0.04;

        // Outer ambient glow
        const outerGrad = ctx.createRadialGradient(s.x, s.y, s.radius * 0.3, s.x, s.y, s.coronaRadius * 1.9 * pulse);
        outerGrad.addColorStop(0, s.coreColor);
        outerGrad.addColorStop(0.24, s.midColor);
        outerGrad.addColorStop(0.45, s.outerColor);
        outerGrad.addColorStop(0.68, 'rgba(255, 110, 40, 0.14)');
        outerGrad.addColorStop(1, 'rgba(255, 90, 20, 0)');
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.coronaRadius * 1.9 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Flare telegraph warning ring
        if (world.flareWarning > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(255, 120, 60, ${0.35 + world.flareWarning * 0.55})`;
          ctx.lineWidth = 3 + world.flareWarning * 5;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.radius + 18 + (1 - world.flareWarning) * 52, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Photosphere disk
        const coreGrad = ctx.createRadialGradient(s.x - s.radius * 0.2, s.y - s.radius * 0.2, 4, s.x, s.y, s.radius);
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.6, s.coreColor);
        coreGrad.addColorStop(1, s.midColor);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();

        // Animated solar prominence arcs on the photosphere limb
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.strokeStyle = s.outerColor;
        ctx.globalAlpha = 0.38;
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i += 1) {
          const a = i * (Math.PI * 0.5) + this.time * 0.22 + s.x * 0.01;
          const lift = s.radius + 6 + Math.sin(this.time * 2.8 + i * 1.7) * 5;
          ctx.beginPath();
          ctx.arc(0, 0, lift, a, a + 0.38);
          ctx.stroke();
        }
        ctx.restore();

        // Rotating soft corona rays
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(this.time * 0.16);
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = s.midColor;
        const spikes = 10;
        for (let i = 0; i < spikes; i += 1) {
          ctx.rotate((Math.PI * 2) / spikes);
          ctx.beginPath();
          ctx.moveTo(s.radius * 0.9, -5);
          ctx.lineTo(s.coronaRadius * (0.9 + (i % 2) * 0.22), 0);
          ctx.lineTo(s.radius * 0.9, 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawFlares(ctx, world) {
      if (!world.flares.length) return;
      ctx.save();
      for (const f of world.flares) {
        const alpha = U.clamp(1 - f.radius / f.maxRadius, 0, 1) * 0.65;
        ctx.strokeStyle = f.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = f.width * 0.55;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#fff3c4';
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPlanets(ctx, world) {
      const sprite = this.assets.get('planetRinged');
      for (const p of world.planets) {
        // Subtle gravity halo
        const halo = ctx.createRadialGradient(p.x, p.y, p.radius * 0.8, p.x, p.y, p.radius * 2.1);
        halo.addColorStop(0, 'rgba(76, 201, 240, 0.22)');
        halo.addColorStop(1, 'rgba(76, 201, 240, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();

        if (sprite && p.ringed) {
          const drawW = p.radius * 4.65;
          const drawH = drawW * (120 / 180);
          ctx.drawImage(sprite, p.x - drawW / 2, p.y - drawH / 2, drawW, drawH);
        } else {
          const g = ctx.createRadialGradient(p.x - p.radius * 0.3, p.y - p.radius * 0.3, 4, p.x, p.y, p.radius);
          g.addColorStop(0, '#93c5fd');
          g.addColorStop(0.55, p.color);
          g.addColorStop(1, '#0f172a');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _drawRelays(ctx, relays) {
      const sprite = this.assets.get('relayBeacon');
      for (const r of relays) {
        const pulse = Math.sin(this.time * 3.2 + r.pulse) * 0.5 + 0.5;

        // Capture zone ring
        ctx.save();
        ctx.strokeStyle = r.active
          ? 'rgba(128, 255, 219, 0.22)'
          : `rgba(76, 201, 240, ${0.22 + pulse * 0.16})`;
        ctx.lineWidth = r.active ? 1.5 : 2;
        ctx.setLineDash(r.active ? [] : [8, 8]);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.captureRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Circular charge progress arc
        if (r.progress > 0 && !r.active) {
          ctx.strokeStyle = C.mint;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r.progress);
          ctx.stroke();
        } else if (r.active) {
          const glow = ctx.createRadialGradient(r.x, r.y, 4, r.x, r.y, 68);
          glow.addColorStop(0, 'rgba(128, 255, 219, 0.55)');
          glow.addColorStop(1, 'rgba(128, 255, 219, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 68, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.translate(r.x, r.y);
        ctx.rotate(this.time * (r.active ? 0.9 : 0.35) + r.pulse);
        const size = r.radius * 2.15;
        if (sprite) {
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        } else {
          ctx.strokeStyle = r.active ? C.mint : C.cyan;
          ctx.lineWidth = 3;
          ctx.strokeRect(-r.radius * 0.65, -r.radius * 0.65, r.radius * 1.3, r.radius * 1.3);
        }
        ctx.restore();
      }
    }

    _drawGate(ctx, gate) {
      ctx.save();
      ctx.translate(gate.x, gate.y);

      const glowR = gate.open ? gate.radius * 2.2 : gate.radius * 1.35;
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, glowR);
      if (gate.open) {
        grad.addColorStop(0, 'rgba(220, 255, 245, 0.95)');
        grad.addColorStop(0.38, 'rgba(128, 255, 219, 0.62)');
        grad.addColorStop(0.7, 'rgba(76, 201, 240, 0.25)');
        grad.addColorStop(1, 'rgba(76, 201, 240, 0)');
      } else {
        grad.addColorStop(0, 'rgba(148, 184, 255, 0.14)');
        grad.addColorStop(1, 'rgba(148, 184, 255, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Rotating outer portal ring
      ctx.rotate(this.time * (gate.open ? 1.15 : 0.25));
      ctx.strokeStyle = gate.open ? C.mint : 'rgba(148, 184, 255, 0.35)';
      ctx.lineWidth = gate.open ? 4 : 2.5;
      ctx.setLineDash([18, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, gate.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner counter-rotating ring
      ctx.rotate(-this.time * (gate.open ? 2.1 : 0.45));
      ctx.strokeStyle = gate.open ? C.gold : 'rgba(148, 184, 255, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const sides = 6;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const px = Math.cos(a) * (gate.radius * 0.72);
        const py = Math.sin(a) * (gate.radius * 0.72);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }

    _drawOrbs(ctx, orbs) {
      const sprite = this.assets.get('photonOrb');
      for (const o of orbs) {
        if (o.collected) continue;
        const bob = Math.sin(this.time * 3.4 + o.phase) * 4;
        const s = 34 + Math.sin(this.time * 4 + o.phase) * 3;
        if (sprite) {
          ctx.drawImage(sprite, o.x - s / 2, o.y + bob - s / 2, s, s);
        } else {
          ctx.fillStyle = C.gold;
          ctx.beginPath();
          ctx.arc(o.x, o.y + bob, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _drawAsteroids(ctx, asteroids) {
      for (const a of asteroids) {
        const sprite = this.assets.get(a.variant);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        const size = a.radius * 2.25;
        if (sprite) {
          ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        } else {
          ctx.fillStyle = '#57504b';
          ctx.strokeStyle = '#9c938a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, a.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawDebris(ctx, debris) {
      if (!debris || !debris.length) return;
      ctx.save();
      for (const d of debris) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.angle);
        const s = d.radius;
        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(s, -s * 0.25);
        ctx.lineTo(s * 0.15, s * 0.8);
        ctx.lineTo(-s * 0.9, s * 0.2);
        ctx.lineTo(-s * 0.35, -s * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Blinking salvage beacon
        ctx.fillStyle = '#ff9f1c';
        ctx.globalAlpha = 0.55 + Math.sin(this.time * 6 + d.angle) * 0.4;
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawPrediction(ctx, craft) {
      const pts = craft.prediction;
      if (!pts || pts.length < 2) return;
      ctx.save();
      for (let i = 0; i < pts.length; i += 2) {
        const p = pts[i];
        const alpha = (1 - i / pts.length) * 0.42;
        ctx.fillStyle = craft.burstTimer > 0 ? C.gold : C.cyan;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2 - (i / pts.length) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawTrail(ctx, craft) {
      const trail = craft.trail;
      if (trail.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i += 1) {
        const a = trail[i - 1];
        const b = trail[i];
        const t = i / trail.length;
        ctx.strokeStyle = b.burst ? C.gold : b.skim ? '#ffb703' : C.cyan;
        ctx.globalAlpha = t * (b.burst ? 0.72 : 0.44);
        ctx.lineWidth = t * (b.burst ? 9 : 4.5);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawThrustVector(ctx, craft) {
      // Subtle cyan incoming solar wind indicator near the sail
      if ((craft.windIntensity || 0) > 8) {
        const wx = craft.windX || 0;
        const wy = craft.windY || 0;
        const wLen = Math.min(54, 18 + craft.lastFlux * 12);
        const startX = craft.x - wx * (wLen + 36);
        const startY = craft.y - wy * (wLen + 36);
        const endX = startX + wx * wLen;
        const endY = startY + wy * wLen;
        ctx.save();
        ctx.strokeStyle = 'rgba(76, 201, 240, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(76, 201, 240, 0.65)';
        const wa = Math.atan2(wy, wx);
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - Math.cos(wa - 0.55) * 6, endY - Math.sin(wa - 0.55) * 6);
        ctx.lineTo(endX - Math.cos(wa + 0.55) * 6, endY - Math.sin(wa + 0.55) * 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const mag = Math.hypot(craft.thrustX, craft.thrustY);
      if (mag < 8) return;
      const len = Math.min(82, 18 + mag * 0.24);
      const ux = craft.thrustX / mag;
      const uy = craft.thrustY / mag;
      const ex = craft.x + ux * len;
      const ey = craft.y + uy * len;

      ctx.save();
      ctx.strokeStyle = craft.burstTimer > 0 ? C.gold : 'rgba(255, 209, 102, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(craft.x + ux * 18, craft.y + uy * 18);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Arrowhead
      const head = 7;
      const a = Math.atan2(uy, ux);
      ctx.fillStyle = C.gold;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a - 0.5) * head, ey - Math.sin(a - 0.5) * head);
      ctx.lineTo(ex - Math.cos(a + 0.5) * head, ey - Math.sin(a + 0.5) * head);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawCraft(ctx, craft) {
      const blink = craft.invulnTimer > 0 && Math.floor(craft.invulnTimer * 14) % 2 === 0;
      ctx.save();
      ctx.translate(craft.x, craft.y);
      ctx.rotate(craft.angle);
      if (blink) ctx.globalAlpha = 0.45;

      // Solar Burst aura around the craft
      if (craft.burstTimer > 0) {
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
        g.addColorStop(0, 'rgba(255, 240, 175, 0.85)');
        g.addColorStop(0.5, 'rgba(255, 168, 40, 0.38)');
        g.addColorStop(1, 'rgba(255, 168, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dynamic Solar Sail Wing (rotates independently on gimbal mast & scales with deployment)
      const sailScaleY = 0.28 + craft.sailDeploy * 0.82;
      const sailSprite = this.assets.get('sailWing');
      const sailFlex = Math.sin(this.time * 7.5 + craft.x * 0.02) * (0.6 + Math.min(2.2, craft.lastFlux * 0.9));

      ctx.save();
      // Connecting truss boom from central fuselage to gimbal mast
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-10, 0);
      ctx.stroke();

      // Rotate sail independently relative to spacecraft hull
      ctx.translate(-10, 0);
      ctx.rotate(craft.sailOffset || 0);

      if (sailSprite) {
        const sw = 54;
        const sh = 114 * sailScaleY;
        ctx.save();
        ctx.translate(sailFlex * 0.35, 0);
        ctx.shadowColor = craft.burstTimer > 0 ? '#ffd166' : '#4cc9f0';
        ctx.shadowBlur = 10 + Math.min(20, craft.lastFlux * 10);
        ctx.drawImage(sailSprite, -sw * 0.5, -sh * 0.5, sw, sh);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(128, 255, 219, 0.82)';
        ctx.beginPath();
        ctx.moveTo(0, -52 * sailScaleY);
        ctx.lineTo(-14, 0);
        ctx.lineTo(0, 52 * sailScaleY);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Spacecraft Hull Sprite
      const hullSprite = this.assets.get('shipHull');
      if (hullSprite) {
        ctx.drawImage(hullSprite, -30, -20, 60, 40);
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-16, -9);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-16, 9);
        ctx.closePath();
        ctx.fill();
      }

      // RCS maneuvering thruster puffs while rotating
      if (Math.abs(craft.turnInput || 0) > 0.15) {
        const side = craft.turnInput > 0 ? -1 : 1;
        ctx.fillStyle = 'rgba(128, 255, 219, 0.78)';
        ctx.beginPath();
        ctx.moveTo(14, side * 9);
        ctx.lineTo(11, side * (17 + Math.random() * 8));
        ctx.lineTo(17, side * 9);
        ctx.closePath();
        ctx.fill();
      }

      // Diegetic Sail Angle Protractor Arc (-75° to +75° relative to hull)
      ctx.save();
      ctx.translate(-10, 0);
      const maxArc = (75 * Math.PI) / 180;
      ctx.strokeStyle = 'rgba(76, 201, 240, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 44, -maxArc, maxArc);
      ctx.stroke();

      // Current sail angle indicator tick & normal line
      const sa = craft.sailOffset || 0;
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * 37, Math.sin(sa) * 37);
      ctx.lineTo(Math.cos(sa) * 50, Math.sin(sa) * 50);
      ctx.stroke();
      ctx.restore();

      // Shield shimmer while invulnerable
      if (craft.invulnTimer > 0) {
        ctx.strokeStyle = 'rgba(128, 255, 219, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      ctx.save();
      for (const p of particles) {
        const a = U.clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFloatingTexts(ctx, texts) {
      ctx.save();
      ctx.font = '700 13px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      for (const ft of texts) {
        const a = U.clamp(ft.life / ft.maxLife, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    _drawCompassArrows(ctx, world, craft, w, h) {
      const targets = [];
      for (const r of world.relays) {
        if (!r.active) {
          targets.push({ x: r.x, y: r.y, color: C.cyan, shape: 'diamond' });
        }
      }
      if (world.gate.open) {
        targets.push({ x: world.gate.x, y: world.gate.y, color: C.mint, shape: 'gate' });
      }

      const margin = 48;
      const halfW = w * 0.5 - margin;
      const halfH = h * 0.5 - margin;

      ctx.save();
      for (const t of targets) {
        const dx = t.x - this.camX;
        const dy = t.y - this.camY;
        if (Math.abs(dx) < halfW && Math.abs(dy) < halfH) continue; // Already visible

        const a = Math.atan2(dy, dx);
        const rx = w * 0.5 + Math.cos(a) * Math.min(halfW - 14, Math.min(w, h) * 0.43);
        const ry = h * 0.5 + Math.sin(a) * Math.min(halfH - 18, Math.min(w, h) * 0.42);

        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a);
        ctx.fillStyle = t.color;
        ctx.globalAlpha = t.shape === 'gate' ? 0.95 : 0.78;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-7, -7);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Subtle distance readout beneath off-screen objective marker
        const distM = Math.round(Math.hypot(t.x - craft.x, t.y - craft.y));
        ctx.save();
        ctx.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.85;
        ctx.fillText(`${distM}m`, rx, ry + 20);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawRadar(ctx, world, craft, w, h) {
      const r = Math.min(58, Math.max(44, Math.round(Math.min(w, h) * 0.085)));
      const cx = w - r - 18;
      const cy = h - r - 18;
      const scale = (r - 6) / world.sector.worldRadius;

      ctx.save();
      // Glass circle
      ctx.fillStyle = 'rgba(7, 13, 30, 0.72)';
      ctx.strokeStyle = 'rgba(148, 184, 255, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle inner ring
      ctx.strokeStyle = 'rgba(148, 184, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
      ctx.stroke();

      // Stars
      for (const s of world.stars) {
        ctx.fillStyle = s.midColor;
        ctx.beginPath();
        ctx.arc(cx + s.x * scale, cy + s.y * scale, Math.max(3, s.radius * scale * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // Planets
      for (const p of world.planets) {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.arc(cx + p.x * scale, cy + p.y * scale, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Relays
      for (const rel of world.relays) {
        ctx.fillStyle = rel.active ? 'rgba(128, 255, 219, 0.45)' : C.cyan;
        ctx.beginPath();
        ctx.arc(cx + rel.x * scale, cy + rel.y * scale, rel.active ? 2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gate
      ctx.strokeStyle = world.gate.open ? C.mint : 'rgba(148, 184, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + world.gate.x * scale, cy + world.gate.y * scale, world.gate.open ? 4.2 : 3, 0, Math.PI * 2);
      ctx.stroke();

      // Player craft dot
      const px = cx + craft.x * scale;
      const py = cy + craft.y * scale;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(craft.angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(4.5, 0);
      ctx.lineTo(-3, -2.8);
      ctx.lineTo(-3, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }
  }

  SS.Renderer = Renderer;
})(window);

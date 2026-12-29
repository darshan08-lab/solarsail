/* ==========================================================================
   Solar Sail — Entities & World Object Builders
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});
  const C = SS.CONFIG;
  const U = SS.Utils;

  class Craft {
    constructor(spawn) {
      this.x = spawn.x;
      this.y = spawn.y;
      this.vx = spawn.vx;
      this.vy = spawn.vy;
      this.angle = spawn.angle;
      this.angularVel = 0;        // smoothed hull angular velocity for controlled turning
      this.sailOffset = 0;        // independent sail gimbal angle relative to hull (rad)
      this.sailAngularVel = 0;    // smoothed angular velocity for fluid sail rotation
      this.turnInput = 0;         // used for RCS maneuvering thruster VFX
      this.sailDeploy = C.SAIL_DEFAULT;
      this.radius = C.CRAFT_RADIUS;

      this.hull = C.MAX_HULL;
      this.sailDurability = 100;  // 0..100% sail membrane integrity
      this.charge = 55;           // 0..100% spacecraft energy (Solar Burst)
      this.burstTimer = 0;
      this.invulnTimer = 0;
      this.heatLevel = 0;       // 0..1 proximity heat to star photosphere
      this.skimming = false;
      this.skimCooldown = 0;

      // Telemetry for renderer & HUD
      this.lastFlux = 0;
      this.thrustX = 0;
      this.thrustY = 0;
      this.windX = 1;
      this.windY = 0;
      this.windIntensity = 0;
      this.sailCosTheta = 0;
      this.gravX = 0;
      this.gravY = 0;
      this.trail = [];
      this.prediction = [];
    }

    pushTrail() {
      this.trail.push({
        x: this.x,
        y: this.y,
        burst: this.burstTimer > 0,
        skim: this.skimming,
        alpha: 1
      });
      if (this.trail.length > 42) {
        this.trail.shift();
      }
    }
  }

  class Asteroid {
    constructor(x, y, vx, vy, radius, variant, rotSpeed) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.radius = radius;
      this.variant = variant; // 'asteroidA' | 'asteroidB'
      this.angle = Math.random() * Math.PI * 2;
      this.rotSpeed = rotSpeed;
    }
  }

  class Relay {
    constructor(x, y, index) {
      this.x = x;
      this.y = y;
      this.index = index;
      this.radius = C.RELAY_RADIUS;
      this.captureRadius = C.RELAY_CAPTURE_RADIUS;
      this.progress = 0; // 0..1
      this.active = false;
      this.pulse = Math.random() * Math.PI * 2;
    }
  }

  class PhotonOrb {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.radius = 16;
      this.collected = false;
      this.phase = Math.random() * Math.PI * 2;
    }
  }

  class SolarFlare {
    constructor(star) {
      this.x = star.x;
      this.y = star.y;
      this.radius = star.radius + 16;
      this.maxRadius = 1550;
      this.speed = 430;
      this.width = 76;
      this.color = star.outerColor;
      this.alive = true;
    }
  }

  class Particle {
    constructor(x, y, vx, vy, life, size, color, glow) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.life = life;
      this.maxLife = life;
      this.size = size;
      this.color = color;
      this.glow = Boolean(glow);
    }
  }

  class FloatingText {
    constructor(x, y, text, color) {
      this.x = x;
      this.y = y;
      this.vy = -42;
      this.text = text;
      this.color = color;
      this.life = 1.05;
      this.maxLife = 1.05;
    }
  }

  function buildSectorWorld(sector) {
    const rng = U.createRng(sector.id * 9187 + 1337);
    const stars = sector.stars.map((s) => ({ ...s }));
    const planets = sector.planets.map((p) => ({ ...p }));
    const relays = sector.relays.map((r, i) => new Relay(r.x, r.y, i));
    const gate = {
      x: sector.gate.x,
      y: sector.gate.y,
      radius: C.GATE_RADIUS,
      open: false,
      spin: 0
    };

    const isClear = (x, y, pad, extraChecks) => {
      if (U.dist(x, y, 0, 0) > sector.worldRadius - 110) return false;
      if (U.dist(x, y, sector.spawn.x, sector.spawn.y) < pad + 110) return false;
      if (U.dist(x, y, gate.x, gate.y) < pad + 90) return false;
      for (const s of stars) {
        if (U.dist(x, y, s.x, s.y) < s.coronaRadius + pad + 40) return false;
      }
      for (const p of planets) {
        if (U.dist(x, y, p.x, p.y) < p.radius + pad + 65) return false;
      }
      if (extraChecks) {
        for (const r of relays) {
          if (U.dist(x, y, r.x, r.y) < r.captureRadius + pad * 0.45) return false;
        }
      }
      return true;
    };

    // Place golden Photon Orbs along graceful orbital arcs and around relays
    const orbs = [];
    for (let i = 0; i < sector.orbCount; i += 1) {
      let placed = false;
      for (let attempt = 0; attempt < 30 && !placed; attempt += 1) {
        const star = stars[i % stars.length];
        const a = (i / sector.orbCount) * Math.PI * 2 + (rng() - 0.5) * 0.55;
        const r = U.randRange(star.skimRadius + 55, sector.worldRadius - 210);
        const x = star.x + Math.cos(a) * r;
        const y = star.y + Math.sin(a) * r;
        if (!isClear(x, y, 22, false)) continue;
        let overlap = false;
        for (const o of orbs) {
          if (U.dist(x, y, o.x, o.y) < 76) {
            overlap = true;
            break;
          }
        }
        if (!overlap) {
          orbs.push(new PhotonOrb(x, y));
          placed = true;
        }
      }
    }

    // Place drifting Asteroids keeping lanes readable and fair
    const asteroids = [];
    for (let i = 0; i < sector.asteroidCount; i += 1) {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const a = rng() * Math.PI * 2;
        const r = U.randRange(sector.asteroidMinDist + 90, sector.worldRadius - 140);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        const radius = U.randRange(20, 38);
        if (!isClear(x, y, radius + 34, true)) continue;
        let overlap = false;
        for (const ast of asteroids) {
          if (U.dist(x, y, ast.x, ast.y) < ast.radius + radius + 58) {
            overlap = true;
            break;
          }
        }
        if (overlap) continue;

        const speed = U.randRange(sector.asteroidSpeed * 0.45, sector.asteroidSpeed);
        const dir = a + Math.PI * 0.5 + (rng() - 0.5) * 0.8;
        const variant = rng() > 0.48 ? 'asteroidA' : 'asteroidB';
        const rotSpeed = (rng() - 0.5) * 0.8;
        asteroids.push(
          new Asteroid(x, y, Math.cos(dir) * speed, Math.sin(dir) * speed, radius, variant, rotSpeed)
        );
        break;
      }
    }

    // Place smaller metallic Space Debris shards
    const debris = [];
    const debrisCount = Math.max(4, Math.floor(sector.asteroidCount * 0.35));
    for (let i = 0; i < debrisCount; i += 1) {
      for (let attempt = 0; attempt < 24; attempt += 1) {
        const a = rng() * Math.PI * 2;
        const r = U.randRange(sector.asteroidMinDist + 110, sector.worldRadius - 160);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        const radius = U.randRange(9, 14);
        if (!isClear(x, y, radius + 28, true)) continue;
        const speed = U.randRange(sector.asteroidSpeed * 0.8, sector.asteroidSpeed * 1.4);
        const dir = a + Math.PI * 0.5 + (rng() - 0.5) * 1.1;
        debris.push({
          x, y,
          vx: Math.cos(dir) * speed,
          vy: Math.sin(dir) * speed,
          radius,
          angle: rng() * Math.PI * 2,
          rotSpeed: (rng() - 0.5) * 2.8
        });
        break;
      }
    }

    // Ambient solar wind motes for crisp sense of radiation speed
    const motes = [];
    for (let i = 0; i < 95; i += 1) {
      const star = stars[i % stars.length];
      motes.push({
        starIndex: i % stars.length,
        angle: rng() * Math.PI * 2,
        dist: U.randRange(star.radius + 35, sector.worldRadius),
        speed: U.randRange(110, 210),
        len: U.randRange(14, 34),
        alpha: U.randRange(0.14, 0.42)
      });
    }

    return {
      sector,
      stars,
      planets,
      relays,
      gate,
      orbs,
      asteroids,
      debris,
      flares: [],
      particles: [],
      floatingTexts: [],
      motes,
      flareTimer: sector.flareInterval > 0 ? sector.flareInterval * 0.7 : 0,
      flareWarning: 0
    };
  }

  SS.Entities = {
    Craft,
    Asteroid,
    Relay,
    PhotonOrb,
    SolarFlare,
    Particle,
    FloatingText,
    buildSectorWorld
  };
})(window);

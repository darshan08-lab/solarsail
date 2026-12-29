/* ==========================================================================
   Solar Sail — Orbital & Solar Radiation Pressure Physics
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});
  const C = SS.CONFIG;
  const U = SS.Utils;

  const P = {};

  /**
   * Computes net gravitational acceleration and solar radiation pressure
   * acceleration at position (x, y) for a sail with normal angle & deploy ratio.
   */
  P.sampleForces = function (x, y, sailAngle, sailDeploy, world, includeFlares) {
    let gx = 0;
    let gy = 0;
    let tx = 0;
    let ty = 0;
    let totalFlux = 0;
    let maxHeat = 0;
    let skimming = false;
    let windX = 0;
    let windY = 0;
    let windIntensity = 0;
    let bestCosTheta = 0;

    const nx = Math.cos(sailAngle);
    const ny = Math.sin(sailAngle);

    // Stars: inverse-square gravity + specular solar radiation pressure
    for (let i = 0; i < world.stars.length; i += 1) {
      const s = world.stars[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const dSq = Math.max(dx * dx + dy * dy, (s.radius + 20) * (s.radius + 20));
      const d = Math.sqrt(dSq);
      let lx = dx / d; // away from star
      let ly = dy / d;

      // Optional shifting solar wind cross-current (Level 2+)
      if (world.sector.windShiftSpeed) {
        const shift = Math.sin(Date.now() * 0.001 * world.sector.windShiftSpeed) * (world.sector.windShiftAmp || 0.35);
        const cs = Math.cos(shift);
        const sn = Math.sin(shift);
        const rlx = lx * cs - ly * sn;
        const rly = lx * sn + ly * cs;
        lx = rlx;
        ly = rly;
      }

      // Gravity pulls inward toward the star
      const gMag = s.gravity / dSq;
      gx -= lx * gMag;
      gy -= ly * gMag;

      // Radiation flux falls off gently with inverse-square (clamped for playability)
      const flux = Math.min(260, (s.flux / (dSq + 16000)) * C.SOLAR_PRESSURE_SCALE);
      totalFlux += flux / 85;
      windX += lx * flux;
      windY += ly * flux;
      windIntensity += flux;

      // Specular reflection off sail surface (creates true tacking!)
      const dot = nx * lx + ny * ly;
      const cosTheta = Math.abs(dot);
      if (cosTheta > bestCosTheta) bestCosTheta = cosTheta;
      const reflectSign = dot >= 0 ? 1 : -1;

      const area = 0.08 + sailDeploy * 0.92;
      const specMag = flux * area * (cosTheta * cosTheta) * 1.15;
      const diffMag = flux * area * cosTheta * 0.28;

      tx += (nx * reflectSign * specMag) + (lx * diffMag);
      ty += (ny * reflectSign * specMag) + (ly * diffMag);

      // Corona heat & perihelion skim zone
      if (d < s.coronaRadius) {
        const h = U.clamp(1 - (d - s.radius) / Math.max(1, s.coronaRadius - s.radius), 0, 1);
        if (h > maxHeat) maxHeat = h;
      }
      if (d >= s.radius + 26 && d <= s.skimRadius) {
        skimming = true;
      }
    }

    // Ringed Planets: pure gravitational slingshot wells
    for (let i = 0; i < world.planets.length; i += 1) {
      const p = world.planets[i];
      const dx = p.x - x;
      const dy = p.y - y;
      const dSq = Math.max(dx * dx + dy * dy, (p.radius + 24) * (p.radius + 24));
      const d = Math.sqrt(dSq);
      const gMag = p.gravity / (dSq + 4500);
      gx += (dx / d) * gMag;
      gy += (dy / d) * gMag;
    }

    // Active Solar Flares push powerfully when the sail is deployed
    if (includeFlares && world.flares && world.flares.length > 0) {
      for (let i = 0; i < world.flares.length; i += 1) {
        const f = world.flares[i];
        const dx = x - f.x;
        const dy = y - f.y;
        const d = Math.hypot(dx, dy) || 1;
        const band = Math.abs(d - f.radius);
        if (band < f.width) {
          const strength = (1 - band / f.width) * (0.25 + sailDeploy * 0.75);
          const lx = dx / d;
          const ly = dy / d;
          const push = 420 * strength;
          tx += lx * push;
          ty += ly * push;
          totalFlux += 1.4 * strength;
        }
      }
    }

    const windMag = Math.hypot(windX, windY) || 1;
    return {
      gx, gy, tx, ty, totalFlux, maxHeat, skimming,
      windX: windX / windMag,
      windY: windY / windMag,
      windIntensity,
      sailCosTheta: bestCosTheta
    };
  };

  /**
   * Computes a lightweight dotted trajectory forecast for visual clarity.
   */
  P.computePrediction = function (craft, world, steps) {
    const out = craft.prediction;
    out.length = 0;

    let x = craft.x;
    let y = craft.y;
    let vx = craft.vx;
    let vy = craft.vy;
    const simDt = 0.055;
    const drag = Math.pow(C.BASE_DRAG, simDt / C.FIXED_DT);

    const sailAngle = craft.angle + (craft.sailOffset || 0);
    for (let i = 0; i < steps; i += 1) {
      const f = P.sampleForces(x, y, sailAngle, craft.sailDeploy, world, false);
      vx += (f.gx + f.tx) * simDt;
      vy += (f.gy + f.ty) * simDt;
      vx *= drag;
      vy *= drag;
      const spd = Math.hypot(vx, vy);
      if (spd > C.MAX_SPEED) {
        vx = (vx / spd) * C.MAX_SPEED;
        vy = (vy / spd) * C.MAX_SPEED;
      }
      x += vx * simDt;
      y += vy * simDt;
      out.push({ x, y });
    }
  };

  SS.Physics = P;
})(window);

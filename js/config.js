/* ==========================================================================
   Solar Sail — Configuration, Palette, and Sector Definitions
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});

  SS.CONFIG = {
    // Fixed physics timestep
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.05,

    // Player craft
    CRAFT_RADIUS: 18,
    MAX_HULL: 3,
    ROTATE_SPEED: 2.85,          // rad/s
    SAIL_ADJUST_SPEED: 1.35,     // deploy fraction / s
    SAIL_MIN: 0.12,
    SAIL_MAX: 1.0,
    SAIL_DEFAULT: 0.72,
    BASE_DRAG: 0.9968,           // gentle damping for crisp arcade-orbital feel
    MAX_SPEED: 460,
    INVULN_TIME: 1.6,

    // Solar radiation pressure & burst
    SOLAR_PRESSURE_SCALE: 1.0,
    BURST_COST: 34,              // % of charge meter per burst
    BURST_DURATION: 0.58,
    BURST_ACCEL: 560,
    SKIM_CHARGE_RATE: 26,        // charge/s while skimming corona
    PASSIVE_CHARGE_RATE: 2.4,    // tiny baseline solar trickle

    // Relay & Warp Gate
    RELAY_RADIUS: 34,
    RELAY_CAPTURE_RADIUS: 112,
    RELAY_CHARGE_RATE: 1.05,     // fills in ~0.95s
    GATE_RADIUS: 58,

    // Scoring
    SCORE_ORB: 100,
    SCORE_RELAY: 350,
    SCORE_SKIM: 150,
    SCORE_SECTOR_BONUS: 600,
    COMBO_WINDOW: 4.5,

    // Camera
    CAMERA_LERP: 6.2,
    CAMERA_LOOKAHEAD: 0.24,

    // Colors
    COLORS: {
      bgDeep: '#050814',
      gold: '#ffd166',
      amber: '#ff9f1c',
      cyan: '#4cc9f0',
      mint: '#80ffdb',
      danger: '#ff5c77',
      white: '#f8fbff',
      starBlue: '#8ecae6'
    },

    STORAGE_KEY: 'solarsail_save_v1'
  };

  /* Handcrafted Sectors
   * Coordinates are centered around (0, 0) within worldRadius.
   * Each sector defines stars, planets (gravity slingshots), relays,
   * photon orbs, asteroids, optional solar flare interval, and warp gate.
   */
  SS.SECTORS = [
    {
      id: 1,
      name: 'Sol Inner Orbit',
      difficulty: 'Easy',
      subtitle: 'Catch the solar breeze and ignite 3 relays.',
      worldRadius: 1120,
      spawn: { x: -420, y: 240, vx: 65, vy: -95, angle: -0.55 },
      flareInterval: 0,
      stars: [
        {
          x: 0, y: 0, radius: 74, coronaRadius: 175, skimRadius: 235,
          gravity: 5200000, flux: 23000000,
          coreColor: '#fffdf2', midColor: '#ffd166', outerColor: '#ff7a18'
        }
      ],
      planets: [],
      relays: [
        { x: -160, y: -330 },
        { x: 430, y: -230 },
        { x: 250, y: 400 }
      ],
      gate: { x: 690, y: 40 },
      asteroidCount: 10,
      asteroidSpeed: 18,
      asteroidMinDist: 230,
      orbCount: 14,
      nebulaTint: 'rgba(255, 168, 60, 0.06)'
    },
    {
      id: 2,
      name: 'Amber Belt',
      difficulty: 'Easy',
      subtitle: 'Shifting solar winds and a ringed giant slingshot.',
      worldRadius: 1260,
      spawn: { x: -640, y: 200, vx: 40, vy: -115, angle: -0.95 },
      flareInterval: 0,
      windShiftSpeed: 0.24,      // gentle rotating solar wind cross-current
      windShiftAmp: 0.42,        // max swing angle in radians (~24 deg)
      stars: [
        {
          x: -140, y: -40, radius: 72, coronaRadius: 170, skimRadius: 230,
          gravity: 5500000, flux: 24500000,
          coreColor: '#fffdf0', midColor: '#ffca57', outerColor: '#ff6d1f'
        }
      ],
      planets: [
        {
          x: 430, y: -150, radius: 48, gravity: 7800000,
          ringed: true, color: '#3b82f6'
        }
      ],
      relays: [
        { x: -340, y: -500 },
        { x: 380, y: -520 },
        { x: 520, y: 390 }
      ],
      gate: { x: 820, y: 50 },
      asteroidCount: 18,
      asteroidSpeed: 28,
      asteroidMinDist: 210,
      orbCount: 18,
      nebulaTint: 'rgba(76, 201, 240, 0.07)'
    },
    {
      id: 3,
      name: 'Flare Corridor',
      difficulty: 'Medium',
      subtitle: 'Fast solar currents, dense moving asteroids & flare surges.',
      worldRadius: 1320,
      spawn: { x: -680, y: -180, vx: 70, vy: 95, angle: 0.35 },
      flareInterval: 8.5,
      windShiftSpeed: 0.34,
      windShiftAmp: 0.50,
      stars: [
        {
          x: -40, y: 20, radius: 80, coronaRadius: 190, skimRadius: 255,
          gravity: 6000000, flux: 31500000,
          coreColor: '#fff6e0', midColor: '#ffab40', outerColor: '#ff4f2c'
        }
      ],
      planets: [
        {
          x: 460, y: 340, radius: 44, gravity: 7000000,
          ringed: true, color: '#38bdf8'
        }
      ],
      relays: [
        { x: -310, y: 560 },
        { x: 260, y: -560 },
        { x: 740, y: -180 }
      ],
      gate: { x: 880, y: 380 },
      asteroidCount: 28,
      asteroidSpeed: 42,
      asteroidMinDist: 215,
      orbCount: 20,
      nebulaTint: 'rgba(255, 92, 119, 0.07)'
    },
    {
      id: 4,
      name: 'Binary Dawn',
      difficulty: 'Medium',
      subtitle: 'Unpredictable twin winds, orbiting planet & limited sail.',
      worldRadius: 1420,
      spawn: { x: -860, y: 120, vx: 75, vy: -90, angle: -0.45 },
      flareInterval: 10.5,
      windShiftSpeed: 0.48,
      windShiftAmp: 0.65,
      startSailDurability: 80,
      stars: [
        {
          x: -290, y: -120, radius: 66, coronaRadius: 155, skimRadius: 210,
          gravity: 4800000, flux: 28000000,
          coreColor: '#fffdf0', midColor: '#ffd166', outerColor: '#ff7f11'
        },
        {
          x: 290, y: 130, radius: 62, coronaRadius: 150, skimRadius: 205,
          gravity: 4600000, flux: 14500000, // weaker blue giant creates strong/weak wind zones
          coreColor: '#f0faff', midColor: '#72efdd', outerColor: '#4895ef'
        }
      ],
      planets: [
        {
          x: 0, y: 460, radius: 44, gravity: 7200000,
          ringed: true, color: '#60a5fa',
          orbitRadius: 460, orbitSpeed: 0.22, orbitAngle: Math.PI * 0.5
        }
      ],
      relays: [
        { x: 0, y: -540 },
        { x: 40, y: 60 },
        { x: 640, y: -420 },
        { x: 520, y: 590 }
      ],
      gate: { x: 960, y: 40 },
      asteroidCount: 22,
      asteroidSpeed: 36,
      asteroidMinDist: 200,
      orbCount: 22,
      nebulaTint: 'rgba(114, 239, 221, 0.06)'
    },
    {
      id: 5,
      name: 'The Heliopause Gate',
      difficulty: 'Hard',
      subtitle: 'Extreme wind bursts, scarce energy & fierce asteroid clusters.',
      worldRadius: 1520,
      spawn: { x: -940, y: 360, vx: 80, vy: -105, angle: -0.6 },
      flareInterval: 6.8,
      windShiftSpeed: 0.62,
      windShiftAmp: 0.72,
      startEnergy: 35,
      sailDamageMultiplier: 1.4,
      stars: [
        {
          x: -360, y: -180, radius: 68, coronaRadius: 162, skimRadius: 220,
          gravity: 5100000, flux: 28500000,
          coreColor: '#fff9e6', midColor: '#ffba49', outerColor: '#ff5238'
        },
        {
          x: 340, y: 180, radius: 64, coronaRadius: 155, skimRadius: 215,
          gravity: 4900000, flux: 29500000,
          coreColor: '#f0faff', midColor: '#4cc9f0', outerColor: '#4361ee'
        }
      ],
      planets: [
        {
          x: 30, y: 540, radius: 46, gravity: 7800000,
          ringed: true, color: '#60a5fa'
        }
      ],
      relays: [
        { x: -580, y: -620 },
        { x: 180, y: -640 },
        { x: 760, y: -360 },
        { x: 640, y: 680 }
      ],
      gate: { x: 1080, y: 20 },
      asteroidCount: 34,
      asteroidSpeed: 46,
      asteroidMinDist: 195,
      orbCount: 24,
      nebulaTint: 'rgba(130, 120, 255, 0.08)'
    },
    {
      id: 6,
      name: 'Outer Horizon',
      difficulty: 'Hard',
      subtitle: 'Final frontier: extreme turbulence, dual giants & strict limits.',
      worldRadius: 1580,
      spawn: { x: -1020, y: 260, vx: 85, vy: -115, angle: -0.65 },
      flareInterval: 5.8,
      windShiftSpeed: 0.78,
      windShiftAmp: 0.85,
      startEnergy: 30,
      startSailDurability: 75,
      sailDamageMultiplier: 1.55,
      stars: [
        {
          x: -380, y: -220, radius: 68, coronaRadius: 162, skimRadius: 222,
          gravity: 5200000, flux: 30500000,
          coreColor: '#fff9e6', midColor: '#ffd166', outerColor: '#ff4f2c'
        },
        {
          x: 360, y: 200, radius: 66, coronaRadius: 158, skimRadius: 218,
          gravity: 5000000, flux: 31500000,
          coreColor: '#f0faff', midColor: '#72efdd', outerColor: '#3a86ff'
        }
      ],
      planets: [
        {
          x: -60, y: 580, radius: 48, gravity: 8200000,
          ringed: true, color: '#60a5fa',
          orbitRadius: 580, orbitSpeed: 0.2, orbitAngle: Math.PI * 0.55
        },
        {
          x: 80, y: -560, radius: 44, gravity: 7400000,
          ringed: true, color: '#38bdf8'
        }
      ],
      relays: [
        { x: -640, y: -640 },
        { x: 240, y: -200 },
        { x: 780, y: -520 },
        { x: 690, y: 680 }
      ],
      gate: { x: 1120, y: 40 },
      asteroidCount: 38,
      asteroidSpeed: 48,
      asteroidMinDist: 190,
      orbCount: 24,
      nebulaTint: 'rgba(255, 92, 119, 0.08)'
    }
  ];
})(window);

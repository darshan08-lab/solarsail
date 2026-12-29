/* ==========================================================================
   Solar Sail — Utilities (Math, Vectors, Seeded PRNG, Persistence)
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});

  const U = {};

  U.clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.distSq = (x1, y1, x2, y2) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  };
  U.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  U.len = (x, y) => Math.hypot(x, y);
  U.normAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  U.angleDiff = (from, to) => U.normAngle(to - from);
  U.randRange = (min, max) => min + Math.random() * (max - min);
  U.randInt = (min, max) => Math.floor(min + Math.random() * (max - min + 1));

  // Simple deterministic Mulberry32 PRNG for consistent starfields/layouts
  U.createRng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Safe localStorage wrapper (handles private browsing or restricted file:// origins)
  U.loadSave = (key) => {
    const fallback = {
      bestScore: 0,
      unlockedSector: 1,
      completedSectors: [],
      levelStars: {},
      levelBest: {},
      achievements: [],
      muted: false
    };
    try {
      const raw = root.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const completed = Array.isArray(parsed.completedSectors)
        ? parsed.completedSectors.map(Number).filter((n) => n >= 1 && n <= SS.SECTORS.length)
        : [];
      const achievements = Array.isArray(parsed.achievements)
        ? parsed.achievements.map(String)
        : [];
      return {
        bestScore: Number(parsed.bestScore) || 0,
        unlockedSector: U.clamp(Number(parsed.unlockedSector) || 1, 1, SS.SECTORS.length),
        completedSectors: Array.from(new Set(completed)),
        levelStars: (parsed.levelStars && typeof parsed.levelStars === 'object') ? parsed.levelStars : {},
        levelBest: (parsed.levelBest && typeof parsed.levelBest === 'object') ? parsed.levelBest : {},
        achievements: Array.from(new Set(achievements)),
        muted: Boolean(parsed.muted)
      };
    } catch (_err) {
      return fallback;
    }
  };

  U.writeSave = (key, data) => {
    try {
      root.localStorage.setItem(key, JSON.stringify(data));
    } catch (_err) {
      // Ignore storage quota / security errors gracefully
    }
  };

  U.formatNumber = (n) => Math.round(n).toLocaleString('en-US');

  SS.Utils = U;
})(window);

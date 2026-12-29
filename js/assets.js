/* ==========================================================================
   Solar Sail — Asset Loader (Sprites with graceful fallback)
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});

  const SPRITE_MANIFEST = {
    shipHull: 'assets/sprites/ship-hull.svg',
    sailWing: 'assets/sprites/sail-wing.svg',
    asteroidA: 'assets/sprites/asteroid-a.svg',
    asteroidB: 'assets/sprites/asteroid-b.svg',
    relayBeacon: 'assets/sprites/relay-beacon.svg',
    planetRinged: 'assets/sprites/planet-ringed.svg',
    photonOrb: 'assets/sprites/photon-orb.svg',
    sunCore: 'assets/sprites/sun-core.svg'
  };

  class AssetLoader {
    constructor() {
      this.sprites = {};
      this.loadedCount = 0;
      this.totalCount = Object.keys(SPRITE_MANIFEST).length;
      this.ready = false;
    }

    loadAll() {
      return new Promise((resolve) => {
        const entries = Object.entries(SPRITE_MANIFEST);
        if (entries.length === 0) {
          this.ready = true;
          resolve(this);
          return;
        }

        let settled = 0;
        const doneOne = () => {
          settled += 1;
          if (settled >= entries.length) {
            this.ready = true;
            resolve(this);
          }
        };

        entries.forEach(([key, src]) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            this.sprites[key] = img;
            this.loadedCount += 1;
            doneOne();
          };
          img.onerror = () => {
            // Leave undefined so Renderer seamlessly falls back to procedural drawing
            console.warn('[SolarSail] Sprite failed to load:', src);
            doneOne();
          };
          img.src = src;
        });
      });
    }

    get(key) {
      const img = this.sprites[key];
      return img && img.complete && img.naturalWidth > 0 ? img : null;
    }
  }

  SS.AssetLoader = AssetLoader;
})(window);

/* ==========================================================================
   Solar Sail — Audio Engine (Preloaded WAV Pools + Web Audio Solar Drone)
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});

  const SFX_MANIFEST = {
    collect: { src: 'assets/audio/collect.wav', volume: 0.42, pool: 4 },
    relay: { src: 'assets/audio/relay.wav', volume: 0.52, pool: 2 },
    boost: { src: 'assets/audio/boost.wav', volume: 0.48, pool: 2 },
    hit: { src: 'assets/audio/hit.wav', volume: 0.56, pool: 3 },
    sectorClear: { src: 'assets/audio/sector-clear.wav', volume: 0.55, pool: 1 },
    gameover: { src: 'assets/audio/gameover.wav', volume: 0.50, pool: 1 },
    click: { src: 'assets/audio/ui-click.wav', volume: 0.30, pool: 3 }
  };

  class AudioEngine {
    constructor(muted) {
      this.muted = Boolean(muted);
      this.pools = {};
      this.indices = {};
      this.ctx = null;
      this.droneGain = null;
      this.droneFilter = null;
      this.unlocked = false;

      this._initPools();
    }

    _initPools() {
      Object.entries(SFX_MANIFEST).forEach(([key, cfg]) => {
        const list = [];
        for (let i = 0; i < cfg.pool; i += 1) {
          try {
            const el = new Audio();
            el.preload = 'auto';
            el.src = cfg.src;
            el.volume = cfg.volume;
            list.push(el);
          } catch (_err) {
            // Audio unavailable in headless environments
          }
        }
        this.pools[key] = list;
        this.indices[key] = 0;
      });
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      this.unlocked = true;
      try {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this._buildSolarDrone();
      } catch (_err) {
        this.ctx = null;
      }
    }

    _buildSolarDrone() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.value = 0.0;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      filter.Q.value = 1.4;

      // Layered harmonic oscillators evoking deep-space ambient music
      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 58.27; // Bb1

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 87.31; // F2

      const oscC = ctx.createOscillator();
      oscC.type = 'sine';
      oscC.frequency.value = 174.61; // F3 shimmer

      const subGain = ctx.createGain();
      subGain.gain.value = 0.25;

      const padGain = ctx.createGain();
      padGain.gain.value = 0.14;

      oscA.connect(filter);
      oscB.connect(subGain);
      subGain.connect(filter);
      oscC.connect(padGain);
      padGain.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);

      oscA.start();
      oscB.start();
      oscC.start();

      this.droneGain = master;
      this.droneFilter = filter;
    }

    updateDrone(active, fluxStrength, speedRatio) {
      if (!this.ctx || !this.droneGain || !this.droneFilter) return;
      const now = this.ctx.currentTime;
      const targetGain = this.muted || !active ? 0.0 : Math.min(0.11, 0.03 + fluxStrength * 0.035 + speedRatio * 0.035);
      const targetFreq = 180 + Math.min(520, fluxStrength * 180 + speedRatio * 240);
      this.droneGain.gain.setTargetAtTime(targetGain, now, 0.12);
      this.droneFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
    }

    play(name) {
      if (this.muted) return;
      const list = this.pools[name];
      if (!list || list.length === 0) return;

      const idx = this.indices[name] % list.length;
      this.indices[name] = idx + 1;
      const el = list[idx];
      try {
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      } catch (_err) {
        // Ignore playback rejections before gesture unlock
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted && this.ctx && this.droneGain) {
        this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }
  }

  SS.AudioEngine = AudioEngine;
})(window);

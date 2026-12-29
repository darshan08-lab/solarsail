/* ==========================================================================
   Solar Sail — Main Game Engine & Loop
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});
  const C = SS.CONFIG;
  const U = SS.Utils;
  const E = SS.Entities;
  const P = SS.Physics;

  class GameEngine {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.assets = new SS.AssetLoader();
      this.ui = new SS.UIManager();
      this.save = U.loadSave(C.STORAGE_KEY);
      this.audio = new SS.AudioEngine(this.save.muted);
      this.input = new SS.InputController(this.canvas);
      this.renderer = new SS.Renderer(this.canvas, this.assets);

      // Game State: 'title' | 'playing' | 'paused' | 'clear' | 'gameover' | 'victory'
      this.state = 'title';
      this.selectedSectorId = 1;
      this.currentSectorId = 1;

      this.world = null;
      this.craft = null;

      this.score = 0;
      this.sectorScore = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.sectorTime = 0;
      this.timeLimit = sector.id === 1 ? 150 : 100 + sector.id * 15; // extra relaxed time for Level 1 tutorial
      this.tutorialStep = sector.id === 1 ? 1 : 0; // 1..3 guided tutorial on Level 1
      this.efficiencyTick = 0;
      this.orbsCollected = 0;
      this.skims = 0;
      this.damageFlash = 0;
      this.hitstopTimer = 0;
      this.lastFrameTime = 0;
      this.accumulator = 0;
      this.trailTick = 0;
      this.rafId = 0;
      this.titleOrbitAngle = 0;

      this._bindUI();
      this._bindInputCallbacks();
      window.addEventListener('resize', () => this.renderer.resize());
      window.addEventListener('orientationchange', () => setTimeout(() => this.renderer.resize(), 120));
    }

    async boot() {
      await this.assets.loadAll();
      this.ui.updateAudioState(this.audio.muted);
      this.ui.updateSettingsUI(this.audio.muted, this.renderer.showPrediction);
      this.enterTitle();
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _bindInputCallbacks() {
      this.input.onFirstGesture = () => this.audio.unlock();
      this.input.onPauseToggle = () => {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      };
      this.input.onRestart = () => {
        if (this.state === 'playing' || this.state === 'paused' || this.state === 'gameover') {
          this.startSector(this.currentSectorId, false);
        }
      };
      this.input.onMuteToggle = () => this.toggleMute();

      this.input.bindTouchButton(document.getElementById('touch-left'), 'left', false);
      this.input.bindTouchButton(document.getElementById('touch-right'), 'right', false);
      this.input.bindTouchButton(document.getElementById('touch-sail-ccw'), 'sailCCW', false);
      this.input.bindTouchButton(document.getElementById('touch-sail-cw'), 'sailCW', false);
      this.input.bindTouchButton(document.getElementById('touch-furl'), 'furl', false);
      this.input.bindTouchButton(document.getElementById('touch-deploy'), 'deploy', false);
      this.input.bindTouchButton(document.getElementById('touch-burst'), null, true);
    }

    _bindUI() {
      const click = () => {
        this.audio.unlock();
        this.audio.play('click');
      };

      document.getElementById('btn-play').addEventListener('click', () => {
        click();
        this.score = 0;
        this.startSector(this.selectedSectorId, false);
      });
      document.getElementById('btn-levels').addEventListener('click', () => {
        click();
        this.ui.showLevels(true);
      });
      document.getElementById('btn-levels-close').addEventListener('click', () => {
        click();
        this.ui.showLevels(false);
      });
      document.getElementById('btn-how').addEventListener('click', () => {
        click();
        this.ui.showHow(true);
      });
      document.getElementById('btn-how-close').addEventListener('click', () => {
        click();
        this.ui.showHow(false);
      });
      document.getElementById('btn-settings').addEventListener('click', () => {
        click();
        this.ui.updateSettingsUI(this.audio.muted, this.renderer.showPrediction);
        this.ui.showSettings(true);
      });
      document.getElementById('btn-settings-close').addEventListener('click', () => {
        click();
        this.ui.showSettings(false);
      });
      document.getElementById('btn-set-audio').addEventListener('click', () => {
        this.audio.unlock();
        this.toggleMute();
        this.ui.updateSettingsUI(this.audio.muted, this.renderer.showPrediction);
      });
      document.getElementById('range-music-vol').addEventListener('input', (e) => {
        this.audio.unlock();
        this.audio.setMusicVolume(Number(e.target.value) / 100);
      });
      document.getElementById('range-sfx-vol').addEventListener('input', (e) => {
        this.audio.unlock();
        this.audio.setSfxVolume(Number(e.target.value) / 100);
      });
      document.getElementById('btn-set-traj').addEventListener('click', () => {
        click();
        this.renderer.showPrediction = !this.renderer.showPrediction;
        this.ui.updateSettingsUI(this.audio.muted, this.renderer.showPrediction);
      });
      document.getElementById('btn-set-reset').addEventListener('click', () => {
        click();
        this.save = { bestScore: 0, unlockedSector: 1, completedSectors: [], muted: this.audio.muted };
        this.selectedSectorId = 1;
        U.writeSave(C.STORAGE_KEY, this.save);
        this.ui.showSettings(false);
        this.enterTitle();
      });
      document.getElementById('btn-exit').addEventListener('click', () => {
        click();
        this.ui.showExit(true);
      });
      document.getElementById('btn-exit-cancel').addEventListener('click', () => {
        click();
        this.ui.showExit(false);
      });
      document.getElementById('btn-exit-confirm').addEventListener('click', () => {
        click();
        this.ui.showExit(false);
        try {
          window.close();
        } catch (_err) {
          // Browsers may block window.close() for user-opened tabs
        }
        this.enterTitle();
      });
      document.getElementById('btn-title-mute').addEventListener('click', () => {
        this.audio.unlock();
        this.toggleMute();
        this.ui.updateSettingsUI(this.audio.muted, this.renderer.showPrediction);
      });

      document.getElementById('btn-mute').addEventListener('click', () => {
        this.audio.unlock();
        this.toggleMute();
      });
      document.getElementById('btn-restart').addEventListener('click', () => {
        click();
        this.startSector(this.currentSectorId, false);
      });
      document.getElementById('btn-pause').addEventListener('click', () => {
        click();
        this.pause();
      });

      document.getElementById('btn-resume').addEventListener('click', () => {
        click();
        this.resume();
      });
      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        click();
        this.startSector(this.currentSectorId, false);
      });
      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        click();
        this.enterTitle();
      });

      document.getElementById('btn-next-sector').addEventListener('click', () => {
        click();
        const nextId = this.currentSectorId + 1;
        if (nextId <= SS.SECTORS.length) {
          this.startSector(nextId, true);
        } else {
          this.enterVictory();
        }
      });
      document.getElementById('btn-clear-replay').addEventListener('click', () => {
        click();
        this.startSector(this.currentSectorId, false);
      });
      document.getElementById('btn-clear-menu').addEventListener('click', () => {
        click();
        this.enterTitle();
      });

      document.getElementById('btn-retry').addEventListener('click', () => {
        click();
        this.startSector(this.currentSectorId, false);
      });
      document.getElementById('btn-over-menu').addEventListener('click', () => {
        click();
        this.enterTitle();
      });

      document.getElementById('btn-play-again').addEventListener('click', () => {
        click();
        this.score = 0;
        this.startSector(1, false);
      });
      document.getElementById('btn-win-menu').addEventListener('click', () => {
        click();
        this.enterTitle();
      });
    }

    toggleMute() {
      const muted = this.audio.toggleMute();
      this.save.muted = muted;
      U.writeSave(C.STORAGE_KEY, this.save);
      this.ui.updateAudioState(muted);
    }

    enterTitle() {
      this.state = 'title';
      // Preview Sector 2 on the title screen so the glowing sun AND ringed planet are visible
      const previewSector = SS.SECTORS[1] || SS.SECTORS[0];
      this.world = E.buildSectorWorld(previewSector);
      this.craft = new E.Craft(previewSector.spawn);
      this.titleOrbitAngle = 2.4;
      this.damageFlash = 0;
      this.audio.updateDrone(false, 0, 0);
      this.ui.showTitle(
        this.save.bestScore,
        this.save.unlockedSector,
        this.save.completedSectors,
        this.selectedSectorId,
        (id) => {
          this.audio.unlock();
          this.audio.play('click');
          this.selectedSectorId = id;
          this.score = 0;
          this.startSector(id, false);
        },
        this.save.levelStars,
        this.save.levelBest
      );
      this.renderer.updateCamera(-210, -25, 1, true);
    }

    startSector(sectorId, keepScore) {
      const sector = SS.SECTORS.find((s) => s.id === sectorId) || SS.SECTORS[0];
      this.currentSectorId = sector.id;
      this.selectedSectorId = sector.id;

      if (!keepScore) {
        this.score = 0;
      }
      this.sectorScore = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.sectorTime = 0;
      this.timeLimit = sector.id === 1 ? 150 : 100 + sector.id * 15; // extra relaxed time for Level 1 tutorial
      this.tutorialStep = sector.id === 1 ? 1 : 0; // 1..3 guided tutorial on Level 1
      this.efficiencyTick = 0;
      this.orbsCollected = 0;
      this.skims = 0;
      this.damageFlash = 0;
      this.hitstopTimer = 0;
      this.input.consumeBurst();

      this.world = E.buildSectorWorld(sector);
      this.craft = new E.Craft(sector.spawn);
      if (typeof sector.startSailDurability === 'number') {
        this.craft.sailDurability = sector.startSailDurability;
      }
      if (typeof sector.startEnergy === 'number') {
        this.craft.charge = sector.startEnergy;
      }
      this.renderer.updateCamera(this.craft.x, this.craft.y, 1, true);

      this.state = 'playing';
      this.ui.hideAllScreens();
      this.ui.showHUD(true);
      if (this.tutorialStep === 1) {
        this.ui.showBanner('TUTORIAL 1/3 · Press Q / E to angle your solar sail', false, 6000);
      } else {
        this.ui.showBanner(`LEVEL ${sector.id} · ${sector.name}`, false, 2800);
      }
    }

    pause() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.audio.updateDrone(false, 0, 0);
      this.ui.showPause(this.world.sector);
    }

    resume() {
      if (this.state !== 'paused') return;
      this.state = 'playing';
      this.lastFrameTime = performance.now();
      this.ui.hidePause();
    }

    enterVictory() {
      this.state = 'victory';
      this.audio.updateDrone(false, 0, 0);
      this.renderer.addShake(8);
      if (this.craft && this.world) {
        this._spawnBurst(this.craft.x, this.craft.y, 40, C.COLORS.gold, 280);
        this._spawnBurst(this.craft.x, this.craft.y, 32, C.COLORS.mint, 240);
      }
      if (this.score > this.save.bestScore) {
        this.save.bestScore = Math.round(this.score);
        U.writeSave(C.STORAGE_KEY, this.save);
      }
      this.ui.showVictory(this.score, this.save.bestScore);
    }

    _loop(ts) {
      const rawDt = (ts - this.lastFrameTime) / 1000;
      this.lastFrameTime = ts;
      const dt = Math.min(C.MAX_FRAME_DT, Math.max(0, rawDt));

      if (this.state === 'title') {
        this._updateTitle(dt);
      } else if (this.state === 'playing') {
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.accumulator += dt;
          while (this.accumulator >= C.FIXED_DT) {
            this._stepPlaying(C.FIXED_DT);
            this.accumulator -= C.FIXED_DT;
          }
        }
        this._syncHUD();
      }

      this.renderer.render(this.world, this.craft, this.state);
      this.rafId = requestAnimationFrame((next) => this._loop(next));
    }

    _updateTitle(dt) {
      this._updateMotes(dt);
      this.titleOrbitAngle += dt * 0.34;
      const r = 340;
      this.craft.x = Math.cos(this.titleOrbitAngle) * r;
      this.craft.y = Math.sin(this.titleOrbitAngle) * r * 0.72;
      this.craft.angle = this.titleOrbitAngle + Math.PI * 0.56;
      this.craft.sailDeploy = 0.8 + Math.sin(this.titleOrbitAngle * 2) * 0.14;
      this.craft.lastFlux = 1.4;
      this.trailTick += dt;
      if (this.trailTick > 0.04) {
        this.trailTick = 0;
        this.craft.pushTrail();
      }
      for (const a of this.world.asteroids) {
        a.angle += a.rotSpeed * dt;
      }
      this.renderer.updateCamera(-210, -25, dt, false);
    }

    _stepPlaying(dt) {
      const world = this.world;
      const craft = this.craft;
      this.sectorTime += dt;

      // Countdown timer check
      if (this.sectorTime >= this.timeLimit) {
        this._gameOver('Mission timer expired.');
        return;
      }

      // Passive efficiency score reward for maintaining effective sail angle
      if (craft.sailDeploy > 0.45 && craft.sailCosTheta > 0.55 && Math.hypot(craft.vx, craft.vy) > 105) {
        this.efficiencyTick += dt;
        if (this.efficiencyTick >= 1.5) {
          this.efficiencyTick = 0;
          this.score += 15;
          this.sectorScore += 15;
        }
      }

      // Guided interactive tutorial progression (Level 1 only)
      if (this.tutorialStep === 1 && Math.abs(craft.sailOffset) > 0.17) {
        this.tutorialStep = 2;
        this.audio.play('click');
        this.ui.showBanner('TUTORIAL 2/3 · Hold W to deploy sail & ride the solar wind', false, 6000);
      } else if (this.tutorialStep === 2 && (craft.sailDeploy >= 0.85 || Math.hypot(craft.vx, craft.vy) > 135)) {
        this.tutorialStep = 3;
        this.audio.play('click');
        this.ui.showBanner('TUTORIAL 3/3 · Reach the 3 cyan Checkpoints to open the Gate', false, 6000);
      } else if (this.tutorialStep === 3 && world.relays.some((r) => r.active)) {
        this.tutorialStep = 0;
        this.ui.showBanner('GREAT SAILING! Light the remaining checkpoints', false, 3200);
      }

      // Combo decay
      if (this.combo > 1) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 1;
      }

      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
      }

      // 1. Controls: Sail rotation & deployment
      let turn = this.input.getTurn();
      if (turn === 0 && this.input.pointer.active) {
        const worldPtrX = this.input.pointer.screenX - this.renderer.width * 0.5 + this.renderer.camX;
        const worldPtrY = this.input.pointer.screenY - this.renderer.height * 0.5 + this.renderer.camY;
        const targetAngle = Math.atan2(worldPtrY - craft.y, worldPtrX - craft.x);
        const diff = U.angleDiff(craft.angle, targetAngle);
        turn = U.clamp(diff * 4.5, -1, 1);
      }
      craft.turnInput = turn;
      // Smooth angular momentum for controlled hull turning
      const targetHullVel = turn * C.ROTATE_SPEED;
      craft.angularVel = U.lerp(craft.angularVel, targetHullVel, 1 - Math.exp(-10 * dt));
      craft.angle = U.normAngle(craft.angle + craft.angularVel * dt);

      // Independent solar sail gimbal angle (-75° to +75° relative to hull) with smooth damping
      const sailRot = this.input.getSailRotate();
      if (sailRot !== 0) {
        this.audio.playSailRotate();
      }
      const targetVel = sailRot * 2.2;
      craft.sailAngularVel = U.lerp(craft.sailAngularVel, targetVel, 1 - Math.exp(-12 * dt));
      const maxOffset = (75 * Math.PI) / 180;
      craft.sailOffset = U.clamp(craft.sailOffset + craft.sailAngularVel * dt, -maxOffset, maxOffset);
      if (Math.abs(craft.sailOffset) >= maxOffset && Math.sign(craft.sailOffset) === Math.sign(craft.sailAngularVel)) {
        craft.sailAngularVel = 0;
      }

      const sailAdj = this.input.getSailAdjust();
      if (sailAdj !== 0) {
        craft.sailDeploy = U.clamp(craft.sailDeploy + sailAdj * C.SAIL_ADJUST_SPEED * dt, C.SAIL_MIN, C.SAIL_MAX);
      }

      // Solar Burst activation
      if (this.input.consumeBurst() && craft.charge >= C.BURST_COST && craft.burstTimer <= 0) {
        craft.charge -= C.BURST_COST;
        craft.burstTimer = C.BURST_DURATION;
        this.audio.play('boost');
        this.renderer.addShake(5);
        this._spawnBurst(craft.x, craft.y, 18, C.COLORS.gold, 220);
      }

      // 2. Solar Flare scheduler (Sectors 3–5)
      if (world.sector.flareInterval > 0) {
        world.flareTimer -= dt;
        world.flareWarning = world.flareTimer < 2.2 ? U.clamp(1 - world.flareTimer / 2.2, 0, 1) : 0;
        if (world.flareTimer <= 0) {
          world.flareTimer = world.sector.flareInterval;
          world.flareWarning = 0;
          const star = world.stars[U.randInt(0, world.stars.length - 1)];
          world.flares.push(new E.SolarFlare(star));
          this.ui.showBanner('SOLAR FLARE INCOMING', true, 2000);
          this.renderer.addShake(6);
          this.audio.play('boost');
        }
      }

      // Update active flare rings
      for (let i = world.flares.length - 1; i >= 0; i -= 1) {
        const f = world.flares[i];
        f.radius += f.speed * dt;
        if (f.radius > f.maxRadius) world.flares.splice(i, 1);
      }

      // 3. Radiation Pressure & Gravity Physics (uses independent sail world angle)
      const sailWorldAngle = craft.angle + craft.sailOffset;
      const forces = P.sampleForces(craft.x, craft.y, sailWorldAngle, craft.sailDeploy, world, true);
      craft.gravX = forces.gx;
      craft.gravY = forces.gy;
      craft.thrustX = forces.tx;
      craft.thrustY = forces.ty;
      craft.windX = forces.windX;
      craft.windY = forces.windY;
      craft.windIntensity = forces.windIntensity;
      craft.sailCosTheta = forces.sailCosTheta;
      craft.lastFlux = forces.totalFlux;
      craft.heatLevel = forces.maxHeat;
      craft.skimming = forces.skimming;

      // Spawn subtle photon deflection sparks bouncing off the sail under solar wind
      if (craft.sailDeploy > 0.25 && forces.sailCosTheta > 0.2 && Math.random() < Math.min(0.65, forces.totalFlux * 0.28)) {
        const sailWorldA = craft.angle + craft.sailOffset;
        const spread = U.randRange(-32, 32) * craft.sailDeploy;
        const px = craft.x - Math.cos(craft.angle) * 10 - Math.sin(sailWorldA) * spread;
        const py = craft.y - Math.sin(craft.angle) * 10 + Math.cos(sailWorldA) * spread;
        const reflectX = forces.windX * -1 + Math.cos(sailWorldA) * 0.8;
        const reflectY = forces.windY * -1 + Math.sin(sailWorldA) * 0.8;
        this._spawnParticle(
          px, py,
          craft.vx * 0.4 + reflectX * U.randRange(45, 95),
          craft.vy * 0.4 + reflectY * U.randRange(45, 95),
          U.randRange(0.18, 0.34),
          U.randRange(1.4, 2.4),
          '#ffe89a'
        );
      }

      // Extreme solar wind & corona heat gradually wear down sail durability
      if (craft.heatLevel > 0.45 && craft.sailDurability > 0) {
        craft.sailDurability = Math.max(0, craft.sailDurability - (craft.heatLevel - 0.3) * 14 * dt);
        this.audio.playWarning();
      }
      if (world.flares.length > 0 && craft.sailDeploy > 0.35 && craft.sailDurability > 0) {
        for (const f of world.flares) {
          const d = Math.hypot(craft.x - f.x, craft.y - f.y);
          if (Math.abs(d - f.radius) < f.width) {
            craft.sailDurability = Math.max(0, craft.sailDurability - 16 * craft.sailDeploy * dt);
          }
        }
      }
      if (craft.sailDurability <= 0) {
        this._gameOver('Solar sail shredded beyond repair.');
        return;
      }

      // Sail durability directly scales effective solar thrust (52% to 100%)
      const sailPerf = 0.52 + 0.48 * (craft.sailDurability / 100);
      let ax = forces.gx + forces.tx * sailPerf;
      let ay = forces.gy + forces.ty * sailPerf;

      if (craft.burstTimer > 0) {
        craft.burstTimer = Math.max(0, craft.burstTimer - dt);
        ax += Math.cos(craft.angle) * C.BURST_ACCEL;
        ay += Math.sin(craft.angle) * C.BURST_ACCEL;
        craft.thrustX += Math.cos(craft.angle) * C.BURST_ACCEL * 0.5;
        craft.thrustY += Math.sin(craft.angle) * C.BURST_ACCEL * 0.5;
        if (Math.random() < 0.7) {
          this._spawnParticle(
            craft.x - Math.cos(craft.angle) * 14,
            craft.y - Math.sin(craft.angle) * 14,
            -Math.cos(craft.angle) * U.randRange(60, 150) + U.randRange(-35, 35),
            -Math.sin(craft.angle) * U.randRange(60, 150) + U.randRange(-35, 35),
            0.35, 3.8, C.COLORS.gold
          );
        }
      }

      craft.vx += ax * dt;
      craft.vy += ay * dt;
      craft.vx *= C.BASE_DRAG;
      craft.vy *= C.BASE_DRAG;

      const speed = Math.hypot(craft.vx, craft.vy);
      if (speed > C.MAX_SPEED) {
        craft.vx = (craft.vx / speed) * C.MAX_SPEED;
        craft.vy = (craft.vy / speed) * C.MAX_SPEED;
      }

      craft.x += craft.vx * dt;
      craft.y += craft.vy * dt;

      // Soft outer Heliopause magnetic containment boundary (prevents leaving playable area)
      const dOrigin = Math.hypot(craft.x, craft.y);
      const warnR = world.sector.worldRadius - 120;
      const maxR = world.sector.worldRadius - craft.radius;
      if (dOrigin > warnR && dOrigin > 0) {
        const nx = craft.x / dOrigin;
        const ny = craft.y / dOrigin;
        const pushFactor = U.clamp((dOrigin - warnR) / Math.max(1, maxR - warnR), 0, 1);
        craft.vx -= nx * pushFactor * 165 * dt;
        craft.vy -= ny * pushFactor * 165 * dt;
      }
      if (dOrigin > maxR) {
        const nx = craft.x / dOrigin;
        const ny = craft.y / dOrigin;
        craft.x = nx * maxR;
        craft.y = ny * maxR;
        const outDot = craft.vx * nx + craft.vy * ny;
        if (outDot > 0) {
          craft.vx -= nx * outDot * 1.65;
          craft.vy -= ny * outDot * 1.65;
          this._spawnBurst(craft.x, craft.y, 6, C.COLORS.cyan, 90);
          this.ui.showBanner('SECTOR BOUNDARY — TURNING BACK', true, 1200);
        }
      }

      // Passive solar trickle & perihelion corona skim reward
      craft.charge = Math.min(100, craft.charge + (C.PASSIVE_CHARGE_RATE + craft.lastFlux * 1.4) * dt);
      if (craft.skimCooldown > 0) craft.skimCooldown -= dt;
      if (craft.skimming) {
        craft.charge = Math.min(100, craft.charge + C.SKIM_CHARGE_RATE * dt);
        if (craft.skimCooldown <= 0 && speed > 105) {
          craft.skimCooldown = 2.6;
          this.skims += 1;
          this._addScore(C.SCORE_SKIM, craft.x, craft.y - 24, 'CORONA SKIM +', C.COLORS.gold);
          this.audio.play('collect');
        }
      }

      if (craft.invulnTimer > 0) craft.invulnTimer = Math.max(0, craft.invulnTimer - dt);

      // Trail & forecast
      this.trailTick += dt;
      if (this.trailTick >= 0.028) {
        this.trailTick = 0;
        craft.pushTrail();
      }
      P.computePrediction(craft, world, 24);

      // 4. World updates & collisions
      this._updateMotes(dt);
      this._updateAsteroids(dt);
      this._updateDebris(dt);
      this._updateOrbs();
      this._updateRelaysAndGate(dt);
      this._updateStarAndPlanetCollisions(dt);
      this._updateParticles(dt);

      // Camera looks gently ahead along velocity vector
      this.renderer.updateCamera(
        craft.x + craft.vx * C.CAMERA_LOOKAHEAD,
        craft.y + craft.vy * C.CAMERA_LOOKAHEAD,
        dt,
        false
      );

      // Dynamic solar wind audio drone
      this.audio.updateDrone(true, U.clamp(craft.lastFlux * 0.45, 0, 1.4), U.clamp(speed / C.MAX_SPEED, 0, 1));
    }

    _updateMotes(dt) {
      const world = this.world;
      for (const m of world.motes) {
        m.dist += m.speed * dt;
        if (m.dist > world.sector.worldRadius) {
          const star = world.stars[m.starIndex];
          m.dist = star.radius + 25;
          m.angle = Math.random() * Math.PI * 2;
        }
      }
    }

    _updateAsteroids(dt) {
      const world = this.world;
      const craft = this.craft;
      const maxR = world.sector.worldRadius - 50;

      for (const a of world.asteroids) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.angle += a.rotSpeed * dt;

        // Wrap gently around outer sector rim
        const d = Math.hypot(a.x, a.y);
        if (d > maxR) {
          const nx = a.x / d;
          const ny = a.y / d;
          a.x = nx * maxR;
          a.y = ny * maxR;
          const outDot = a.vx * nx + a.vy * ny;
          if (outDot > 0) {
            a.vx -= nx * outDot * 2;
            a.vy -= ny * outDot * 2;
          }
        }

        // Player collision
        const hitDist = a.radius + craft.radius - 5;
        if (U.distSq(craft.x, craft.y, a.x, a.y) < hitDist * hitDist) {
          const dx = craft.x - a.x;
          const dy = craft.y - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = dx / dist;
          const ny = dy / dist;

          // Separate & bounce
          craft.x = a.x + nx * (hitDist + 4);
          craft.y = a.y + ny * (hitDist + 4);
          craft.vx = nx * 190 + craft.vx * 0.2;
          craft.vy = ny * 190 + craft.vy * 0.2;

          if (craft.burstTimer > 0) {
            // Burst deflects asteroids cleanly!
            a.vx -= nx * 120;
            a.vy -= ny * 120;
            this._spawnBurst(a.x + nx * a.radius, a.y + ny * a.radius, 12, C.COLORS.gold, 180);
            this.renderer.addShake(4);
          } else {
            this._damageCraft('Shattered on an asteroid cluster.');
          }
        } else if (craft.burstTimer <= 0 && this._pointToSailDist(a.x, a.y) < a.radius + 4) {
          this._damageSailOnly(a.x, a.y, 12);
        }
      }
    }

    _updateOrbs() {
      const craft = this.craft;
      for (const o of this.world.orbs) {
        if (o.collected) continue;
        const pickupR = craft.radius + o.radius + 14;
        if (U.distSq(craft.x, craft.y, o.x, o.y) < pickupR * pickupR) {
          o.collected = true;
          this.orbsCollected += 1;
          craft.charge = Math.min(100, craft.charge + 24);
          this._bumpCombo();
          this._addScore(C.SCORE_ORB, o.x, o.y - 14, '+', C.COLORS.gold);
          this._spawnBurst(o.x, o.y, 12, C.COLORS.gold, 145);
          this.audio.play('collect');
        }
      }
    }

    _updateRelaysAndGate(dt) {
      const world = this.world;
      const craft = this.craft;
      let litCount = 0;

      for (const r of world.relays) {
        if (r.active) {
          litCount += 1;
          continue;
        }
        const d = U.dist(craft.x, craft.y, r.x, r.y);
        if (d < r.captureRadius) {
          r.progress = Math.min(1, r.progress + C.RELAY_CHARGE_RATE * dt);
          if (Math.random() < 0.45) {
            this._spawnParticle(
              r.x + U.randRange(-28, 28),
              r.y + U.randRange(-28, 28),
              (craft.x - r.x) * 0.8,
              (craft.y - r.y) * 0.8,
              0.38, 2.8, C.COLORS.mint
            );
          }
          if (r.progress >= 1) {
            r.active = true;
            litCount += 1;
            craft.charge = Math.min(100, craft.charge + 35);
            this._bumpCombo();
            this._addScore(C.SCORE_RELAY, r.x, r.y - 36, 'RELAY LIT +', C.COLORS.mint);
            if (Math.hypot(craft.vx, craft.vy) >= 120) {
              this._addScore(150, r.x, r.y - 54, 'PRECISION +', C.COLORS.gold);
            }
            this._spawnBurst(r.x, r.y, 26, C.COLORS.mint, 210);
            this.renderer.addShake(6);
            this.audio.play('relay');
          }
        } else if (r.progress > 0) {
          r.progress = Math.max(0, r.progress - dt * 0.22);
        }
      }

      if (!world.gate.open && litCount === world.relays.length) {
        world.gate.open = true;
        this.ui.showBanner('WARP GATE OPEN — HEAD TO THE EXIT', false, 3200);
        this.renderer.addShake(7);
        this.audio.play('relay');
      }

      if (world.gate.open) {
        const dGate = U.dist(craft.x, craft.y, world.gate.x, world.gate.y);
        if (dGate < world.gate.radius + craft.radius * 0.6) {
          this._completeSector();
        }
      }
    }

    _pointToSailDist(px, py) {
      const craft = this.craft;
      const sailA = craft.angle + craft.sailOffset;
      const halfSpan = (48 * (0.28 + craft.sailDeploy * 0.82));
      const cx = craft.x - Math.cos(craft.angle) * 10;
      const cy = craft.y - Math.sin(craft.angle) * 10;
      const dx = -Math.sin(sailA);
      const dy = Math.cos(sailA);
      const x1 = cx - dx * halfSpan;
      const y1 = cy - dy * halfSpan;
      const x2 = cx + dx * halfSpan;
      const y2 = cy + dy * halfSpan;
      const abx = x2 - x1;
      const aby = y2 - y1;
      const t = U.clamp(((px - x1) * abx + (py - y1) * aby) / (abx * abx + aby * aby || 1), 0, 1);
      return Math.hypot(px - (x1 + abx * t), py - (y1 + aby * t));
    }

    _damageSailOnly(x, y, amount) {
      const craft = this.craft;
      if (craft.invulnTimer > 0) return;
      craft.sailDurability = Math.max(10, craft.sailDurability - amount);
      craft.invulnTimer = 0.55;
      this.renderer.addShake(4);
      this._spawnBurst(x, y, 10, C.COLORS.amber, 145);
      this.world.floatingTexts.push(new E.FloatingText(x, y - 16, 'SAIL GRAZE', C.COLORS.gold));
      this.audio.play('hit');
    }

    _updateDebris(dt) {
      const debris = this.world.debris;
      if (!debris) return;
      const craft = this.craft;
      const maxR = this.world.sector.worldRadius - 50;

      for (const d of debris) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.angle += d.rotSpeed * dt;
        const distO = Math.hypot(d.x, d.y);
        if (distO > maxR) {
          const nx = d.x / distO;
          const ny = d.y / distO;
          d.x = nx * maxR;
          d.y = ny * maxR;
          const outDot = d.vx * nx + d.vy * ny;
          if (outDot > 0) {
            d.vx -= nx * outDot * 2;
            d.vy -= ny * outDot * 2;
          }
        }

        const hitDist = d.radius + craft.radius - 4;
        if (U.distSq(craft.x, craft.y, d.x, d.y) < hitDist * hitDist) {
          if (craft.burstTimer > 0) {
            this._spawnBurst(d.x, d.y, 8, C.COLORS.gold, 140);
            continue;
          }
          const nx = (craft.x - d.x) / (Math.hypot(craft.x - d.x, craft.y - d.y) || 1);
          const ny = (craft.y - d.y) / (Math.hypot(craft.x - d.x, craft.y - d.y) || 1);
          craft.vx += nx * 120;
          craft.vy += ny * 120;
          this._damageCraft('Hull punctured by orbital debris.');
        } else if (this._pointToSailDist(d.x, d.y) < d.radius + 4) {
          this._damageSailOnly(d.x, d.y, 9);
        }
      }
    }

    _updateStarAndPlanetCollisions(dt) {
      const craft = this.craft;
      for (const s of this.world.stars) {
        const d = U.dist(craft.x, craft.y, s.x, s.y);
        if (d < s.radius + craft.radius - 2) {
          const nx = (craft.x - s.x) / (d || 1);
          const ny = (craft.y - s.y) / (d || 1);
          craft.x = s.x + nx * (s.radius + craft.radius + 12);
          craft.y = s.y + ny * (s.radius + craft.radius + 12);
          craft.vx = nx * 260;
          craft.vy = ny * 260;
          this._damageCraft('Consumed by the solar photosphere.');
        }
      }
      for (const p of this.world.planets) {
        if (p.orbitRadius && p.orbitSpeed) {
          p.orbitAngle = (p.orbitAngle || 0) + p.orbitSpeed * dt;
          p.x = Math.cos(p.orbitAngle) * p.orbitRadius;
          p.y = Math.sin(p.orbitAngle) * p.orbitRadius;
        }
        const d = U.dist(craft.x, craft.y, p.x, p.y);
        // Dangerous outer planetary atmosphere/radiation zone
        if (d < p.radius * 1.9 && d >= p.radius + craft.radius - 4) {
          craft.sailDurability = Math.max(10, craft.sailDurability - 9 * dt);
          craft.heatLevel = Math.max(craft.heatLevel, 0.55);
          if (Math.random() < 0.25) {
            this._spawnParticle(
              craft.x + U.randRange(-14, 14),
              craft.y + U.randRange(-14, 14),
              U.randRange(-40, 40),
              U.randRange(-40, 40),
              0.28, 2.2, C.COLORS.danger
            );
          }
        }
        if (d < p.radius + craft.radius - 4) {
          const nx = (craft.x - p.x) / (d || 1);
          const ny = (craft.y - p.y) / (d || 1);
          craft.x = p.x + nx * (p.radius + craft.radius + 8);
          craft.y = p.y + ny * (p.radius + craft.radius + 8);
          craft.vx = nx * 210;
          craft.vy = ny * 210;
          this._damageCraft('Pulled into planetary atmosphere.');
        }
      }
    }

    _damageCraft(reason) {
      const craft = this.craft;
      if (craft.invulnTimer > 0 || this.state !== 'playing') return;

      const mult = (this.world && this.world.sector.sailDamageMultiplier) || 1;
      craft.hull -= 1;
      craft.sailDurability = Math.max(0, craft.sailDurability - Math.round(22 * mult));
      craft.invulnTimer = C.INVULN_TIME;
      this.combo = 1;
      this.damageFlash = 0.85;
      this.hitstopTimer = 0.06;
      this.renderer.addShake(11);
      this._spawnBurst(craft.x, craft.y, 20, C.COLORS.danger, 220);
      this.audio.play('hit');

      if (craft.hull <= 0) {
        this._gameOver(reason);
      } else if (craft.sailDurability <= 0) {
        this._gameOver('Solar sail shredded beyond repair.');
      } else {
        this.ui.showBanner(`HULL IMPACT · ${craft.hull} LEFT`, true, 1600);
      }
    }

    _completeSector() {
      const sector = this.world.sector;
      this.score += C.SCORE_SECTOR_BONUS;
      this.sectorScore += C.SCORE_SECTOR_BONUS;
      this.audio.updateDrone(false, 0, 0);
      this.audio.play('sectorClear');

      if (this.score > this.save.bestScore) {
        this.save.bestScore = Math.round(this.score);
      }
      if (!this.save.completedSectors.includes(sector.id)) {
        this.save.completedSectors.push(sector.id);
      }

      // Performance-based star rating (1–3 stars)
      const orbRatio = this.orbsCollected / Math.max(1, this.world.orbs.length);
      const timeRatio = this.sectorTime / Math.max(1, this.timeLimit);
      let stars = 1;
      if (orbRatio >= 0.45 || timeRatio <= 0.72) stars = 2;
      if (orbRatio >= 0.7 && this.craft.hull >= 2 && this.craft.sailDurability >= 50) stars = 3;

      this.save.levelStars = this.save.levelStars || {};
      this.save.levelStars[sector.id] = Math.max(this.save.levelStars[sector.id] || 0, stars);
      this.save.levelBest = this.save.levelBest || {};
      this.save.levelBest[sector.id] = Math.max(this.save.levelBest[sector.id] || 0, Math.round(this.sectorScore));

      // Achievement badges
      this.save.achievements = this.save.achievements || [];
      const grant = (id) => {
        if (!this.save.achievements.includes(id)) this.save.achievements.push(id);
      };
      grant('first_flight');
      if (this.skims >= 2) grant('solar_skimmer');
      if (this.craft.sailDurability >= 90) grant('pristine_sail');
      if (sector.id === SS.SECTORS.length) grant('heliopause_voyager');

      if (sector.id + 1 > this.save.unlockedSector && sector.id + 1 <= SS.SECTORS.length) {
        this.save.unlockedSector = sector.id + 1;
      }
      U.writeSave(C.STORAGE_KEY, this.save);

      if (sector.id === SS.SECTORS.length) {
        this.enterVictory();
        return;
      }

      this.state = 'clear';
      this.ui.showSectorClear({
        sectorId: sector.id,
        sectorName: sector.name,
        time: this.sectorTime,
        relaysLit: this.world.relays.length,
        relaysTotal: this.world.relays.length,
        orbsCollected: this.orbsCollected,
        orbsTotal: this.world.orbs.length,
        score: this.score
      });
    }

    _gameOver(reason) {
      this.state = 'gameover';
      this.audio.updateDrone(false, 0, 0);
      this.audio.play('gameover');
      if (this.score > this.save.bestScore) {
        this.save.bestScore = Math.round(this.score);
        U.writeSave(C.STORAGE_KEY, this.save);
      }
      const lit = this.world.relays.filter((r) => r.active).length;
      this.ui.showGameOver({
        reason,
        time: this.sectorTime,
        score: this.score,
        bestScore: this.save.bestScore,
        relaysLit: lit,
        relaysTotal: this.world.relays.length
      });
    }

    _bumpCombo() {
      this.combo = Math.min(8, this.combo + 1);
      this.comboTimer = C.COMBO_WINDOW;
    }

    _addScore(base, x, y, prefix, color) {
      const gained = base * this.combo;
      this.score += gained;
      this.sectorScore += gained;
      this.world.floatingTexts.push(new E.FloatingText(x, y, `${prefix}${gained}`, color));
    }

    _spawnParticle(x, y, vx, vy, life, size, color) {
      this.world.particles.push(new E.Particle(x, y, vx, vy, life, size, color, false));
    }

    _spawnBurst(x, y, count, color, maxSpeed) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = U.randRange(maxSpeed * 0.25, maxSpeed);
        this._spawnParticle(
          x, y, Math.cos(a) * sp, Math.sin(a) * sp,
          U.randRange(0.28, 0.72), U.randRange(2, 4.5), color
        );
      }
    }

    _updateParticles(dt) {
      const pts = this.world.particles;
      for (let i = pts.length - 1; i >= 0; i -= 1) {
        const p = pts[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) pts.splice(i, 1);
      }

      const fts = this.world.floatingTexts;
      for (let i = fts.length - 1; i >= 0; i -= 1) {
        const ft = fts[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) fts.splice(i, 1);
      }
    }

    _syncHUD() {
      const relaysLit = this.world.relays.filter((r) => r.active).length;
      this.ui.updateHUD({
        sectorId: this.currentSectorId,
        difficulty: this.world.sector.difficulty,
        timeRemaining: this.timeLimit - this.sectorTime,
        relaysLit,
        relaysTotal: this.world.relays.length,
        hull: this.craft.hull,
        score: this.score,
        combo: this.combo,
        sailDeploy: this.craft.sailDeploy,
        sailDurability: this.craft.sailDurability,
        sailOffset: this.craft.sailOffset,
        charge: this.craft.charge,
        speed: Math.hypot(this.craft.vx, this.craft.vy),
        windX: this.craft.windX,
        windY: this.craft.windY,
        flux: this.craft.lastFlux,
        heatLevel: this.craft.heatLevel,
        damageFlash: this.damageFlash
      });
    }
  }

  SS.GameEngine = GameEngine;

  // Auto-boot cleanly when DOM is ready
  window.addEventListener('DOMContentLoaded', () => {
    const engine = new GameEngine();
    root.__SOLAR_SAIL__ = engine;
    engine.boot();
  });
})(window);

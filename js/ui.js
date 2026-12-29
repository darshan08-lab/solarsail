/* ==========================================================================
   Solar Sail — UI & HUD Manager
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});
  const U = SS.Utils;

  class UIManager {
    constructor() {
      this.el = {
        hud: document.getElementById('hud'),
        telemetry: document.getElementById('telemetry'),
        controlHint: document.getElementById('control-hint'),
        touchControls: document.getElementById('touch-controls'),

        sector: document.getElementById('hud-sector'),
        diff: document.getElementById('hud-diff'),
        timer: document.getElementById('hud-timer'),
        relays: document.getElementById('hud-relays'),
        hull: document.getElementById('hud-hull'),
        score: document.getElementById('hud-score'),
        comboWrap: document.getElementById('hud-combo-wrap'),
        combo: document.getElementById('hud-combo'),
        banner: document.getElementById('hud-banner'),

        sailPct: document.getElementById('hud-sail-pct'),
        sailBar: document.getElementById('hud-sail-bar'),
        sailCondPct: document.getElementById('hud-sail-cond-pct'),
        sailCondBar: document.getElementById('hud-sail-cond-bar'),
        sailAngle: document.getElementById('hud-sail-angle'),
        chargePct: document.getElementById('hud-charge-pct'),
        chargeBar: document.getElementById('hud-charge-bar'),
        speed: document.getElementById('hud-speed'),
        windDir: document.getElementById('hud-wind-dir'),
        flux: document.getElementById('hud-flux'),

        vigHeat: document.getElementById('vignette-heat'),
        vigDamage: document.getElementById('vignette-damage'),

        soundWave: document.getElementById('icon-sound-wave'),
        soundMute: document.getElementById('icon-sound-mute'),

        screenTitle: document.getElementById('screen-title'),
        screenLevels: document.getElementById('screen-levels'),
        screenHow: document.getElementById('screen-how'),
        screenSettings: document.getElementById('screen-settings'),
        screenExit: document.getElementById('screen-exit'),
        screenPause: document.getElementById('screen-pause'),
        screenClear: document.getElementById('screen-clear'),
        screenOver: document.getElementById('screen-gameover'),
        screenVictory: document.getElementById('screen-victory'),

        sectorSelect: document.getElementById('sector-select'),
        playSectorHint: document.getElementById('play-sector-hint'),
        titleBest: document.getElementById('title-best'),
        titleMute: document.getElementById('btn-title-mute'),

        setAudio: document.getElementById('btn-set-audio'),
        setTraj: document.getElementById('btn-set-traj'),

        pauseSectorName: document.getElementById('pause-sector-name'),
        clearSectorName: document.getElementById('clear-sector-name'),
        clearTime: document.getElementById('clear-time'),
        clearRelays: document.getElementById('clear-relays'),
        clearOrbs: document.getElementById('clear-orbs'),
        clearScore: document.getElementById('clear-score'),

        overReason: document.getElementById('gameover-reason'),
        overTime: document.getElementById('over-time'),
        overScore: document.getElementById('over-score'),
        overBest: document.getElementById('over-best'),
        overRelays: document.getElementById('over-relays'),

        winScore: document.getElementById('win-score'),
        winBest: document.getElementById('win-best')
      };

      this.bannerTimer = null;
      this.hintTimer = null;

      // Enable touch controls on touch-capable screens
      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      this.isTouch = isTouch;
    }

    hideAllScreens() {
      this.el.screenTitle.classList.add('hidden');
      this.el.screenLevels.classList.add('hidden');
      this.el.screenHow.classList.add('hidden');
      this.el.screenSettings.classList.add('hidden');
      this.el.screenExit.classList.add('hidden');
      this.el.screenPause.classList.add('hidden');
      this.el.screenClear.classList.add('hidden');
      this.el.screenOver.classList.add('hidden');
      this.el.screenVictory.classList.add('hidden');
    }

    showHUD(visible) {
      this.el.hud.classList.toggle('hidden', !visible);
      this.el.telemetry.classList.toggle('hidden', !visible);
      if (this.isTouch) {
        this.el.touchControls.classList.toggle('hidden', !visible);
      }
      if (visible) {
        this.el.controlHint.classList.remove('hidden', 'fade');
        clearTimeout(this.hintTimer);
        this.hintTimer = setTimeout(() => {
          this.el.controlHint.classList.add('fade');
        }, 7000);
      } else {
        this.el.controlHint.classList.add('hidden');
      }
    }

    showTitle(bestScore, unlockedSector, completedSectors, selectedSector, onSelectSector, levelStars, levelBest) {
      this.hideAllScreens();
      this.showHUD(false);
      this.el.titleBest.textContent = U.formatNumber(bestScore);
      if (this.el.playSectorHint) {
        this.el.playSectorHint.textContent = `Level ${selectedSector}`;
      }
      this.el.screenTitle.classList.remove('hidden');

      const completedSet = new Set(completedSectors || []);
      const starsMap = levelStars || {};
      const bestMap = levelBest || {};
      this.el.sectorSelect.innerHTML = '';
      SS.SECTORS.forEach((sec) => {
        const locked = sec.id > unlockedSector;
        const completed = completedSet.has(sec.id);
        const stars = starsMap[sec.id] || 0;
        const best = bestMap[sec.id] || 0;
        const starStr = completed ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '';
        const diffClass = `diff-${sec.difficulty.toLowerCase()}`;
        const statusText = locked
          ? 'LOCKED'
          : completed
            ? `${starStr} · BEST ${U.formatNumber(best)}`
            : sec.id === selectedSector
              ? 'READY · PLAY'
              : 'UNLOCKED · PLAY';
        const statusClass = locked ? 'locked' : completed ? 'completed' : '';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'sector-card' +
          (locked ? ' locked' : '') +
          (completed ? ' completed' : '') +
          (!locked && sec.id === selectedSector ? ' selected' : '');
        btn.disabled = locked;
        btn.innerHTML =
          `<div class="sector-card-top">` +
            `<span class="sector-card-num">${locked ? '🔒 ' : ''}LEVEL ${sec.id}</span>` +
            `<span class="diff-badge ${diffClass}">${sec.difficulty.toUpperCase()}</span>` +
          `</div>` +
          `<span class="sector-card-name">${sec.name}</span>` +
          `<span class="sector-card-desc">${sec.subtitle}</span>` +
          `<span class="sector-card-status ${statusClass}">${statusText}</span>`;
        btn.addEventListener('click', () => onSelectSector(sec.id));
        this.el.sectorSelect.appendChild(btn);
      });
    }

    showLevels(visible) {
      this.el.screenLevels.classList.toggle('hidden', !visible);
    }

    showSettings(visible) {
      this.el.screenSettings.classList.toggle('hidden', !visible);
    }

    showExit(visible) {
      this.el.screenExit.classList.toggle('hidden', !visible);
    }

    updateSettingsUI(muted, showPrediction) {
      if (this.el.setAudio) {
        this.el.setAudio.textContent = muted ? 'OFF' : 'ON';
        this.el.setAudio.classList.toggle('off', muted);
      }
      if (this.el.setTraj) {
        this.el.setTraj.textContent = showPrediction ? 'ON' : 'OFF';
        this.el.setTraj.classList.toggle('off', !showPrediction);
      }
    }

    showHow(visible) {
      this.el.screenHow.classList.toggle('hidden', !visible);
    }

    showPause(sector) {
      this.el.pauseSectorName.textContent = `Sector ${sector.id} — ${sector.name}`;
      this.el.screenPause.classList.remove('hidden');
    }

    hidePause() {
      this.el.screenPause.classList.add('hidden');
    }

    showSectorClear(stats) {
      this.hideAllScreens();
      this.showHUD(false);
      this.el.clearSectorName.textContent = `Level ${stats.sectorId} — ${stats.sectorName}`;
      this.el.clearTime.textContent = `${stats.time.toFixed(1)}s`;
      if (this.el.clearRelays) {
        this.el.clearRelays.textContent = `${stats.relaysLit} / ${stats.relaysTotal}`;
      }
      this.el.clearOrbs.textContent = `${stats.orbsCollected} / ${stats.orbsTotal}`;
      this.el.clearScore.textContent = U.formatNumber(stats.score);
      this.el.screenClear.classList.remove('hidden');
    }

    showGameOver(stats) {
      this.hideAllScreens();
      this.showHUD(false);
      this.el.overReason.textContent = stats.reason;
      if (this.el.overTime) {
        this.el.overTime.textContent = `${stats.time.toFixed(1)}s`;
      }
      this.el.overScore.textContent = U.formatNumber(stats.score);
      this.el.overBest.textContent = U.formatNumber(stats.bestScore);
      this.el.overRelays.textContent = `${stats.relaysLit} / ${stats.relaysTotal}`;
      this.el.screenOver.classList.remove('hidden');
    }

    showVictory(score, bestScore) {
      this.hideAllScreens();
      this.showHUD(false);
      this.el.winScore.textContent = U.formatNumber(score);
      this.el.winBest.textContent = U.formatNumber(bestScore);
      this.el.screenVictory.classList.remove('hidden');
    }

    updateAudioState(muted) {
      this.el.soundWave.classList.toggle('hidden', muted);
      this.el.soundMute.classList.toggle('hidden', !muted);
      this.el.titleMute.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
    }

    showBanner(text, isWarn, durationMs) {
      const b = this.el.banner;
      b.textContent = text;
      b.classList.toggle('warn', Boolean(isWarn));
      b.classList.remove('hidden');
      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => {
        b.classList.add('hidden');
      }, durationMs || 2400);
    }

    updateHUD(data) {
      this.el.sector.textContent = `${data.sectorId} / ${SS.SECTORS.length}`;
      if (this.el.diff && data.difficulty) {
        this.el.diff.textContent = data.difficulty.toUpperCase();
        this.el.diff.className = `diff-badge diff-${data.difficulty.toLowerCase()}`;
      }
      if (this.el.timer) {
        const rem = Math.max(0, Math.ceil(data.timeRemaining));
        const m = Math.floor(rem / 60);
        const s = rem % 60;
        this.el.timer.textContent = `${m}:${s < 10 ? '0' : ''}${s}`;
        this.el.timer.style.color = rem <= 20 ? '#ff5c77' : '#ffd166';
      }
      this.el.relays.textContent = `${data.relaysLit} / ${data.relaysTotal}`;
      this.el.score.textContent = U.formatNumber(data.score);

      if (data.combo > 1) {
        this.el.comboWrap.classList.remove('hidden');
        this.el.combo.textContent = `×${data.combo}`;
      } else {
        this.el.comboWrap.classList.add('hidden');
      }

      const pips = this.el.hull.children;
      const isCrit = data.hull === 1;
      for (let i = 0; i < pips.length; i += 1) {
        pips[i].classList.toggle('active', i < data.hull);
        pips[i].classList.toggle('critical', isCrit);
      }

      const sailPct = Math.round(data.sailDeploy * 100);
      this.el.sailPct.textContent = `${sailPct}%`;
      this.el.sailBar.style.width = `${sailPct}%`;

      if (this.el.sailAngle) {
        const deg = Math.round((data.sailOffset * 180) / Math.PI);
        this.el.sailAngle.textContent = `${deg > 0 ? '+' : ''}${deg}°`;
      }

      const chargePct = Math.round(data.charge);
      this.el.chargePct.textContent = `${chargePct}%`;
      this.el.chargeBar.style.width = `${chargePct}%`;

      if (this.el.sailCondPct && this.el.sailCondBar) {
        const cond = Math.round(data.sailDurability);
        this.el.sailCondPct.textContent = `${cond}%`;
        this.el.sailCondBar.style.width = `${cond}%`;
        this.el.sailCondBar.style.background =
          cond < 35
            ? 'linear-gradient(90deg, #ff5c77, #ff8fa3)'
            : cond < 65
              ? 'linear-gradient(90deg, #ff9f1c, #ffd166)'
              : 'linear-gradient(90deg, #4cc9f0, #80ffdb)';
      }

      this.el.speed.textContent = `${Math.round(data.speed * 0.25)} km/s`;
      if (this.el.windDir) {
        const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
        const deg = Math.round(((Math.atan2(data.windY || 0, data.windX || 1) * 180) / Math.PI + 360) % 360);
        const idx = Math.round(deg / 45) % 8;
        this.el.windDir.textContent = `${arrows[idx]} ${deg}°`;
      }
      this.el.flux.textContent = `${data.flux.toFixed(1)}×`;

      this.el.vigHeat.style.opacity = String(U.clamp(data.heatLevel * 0.9, 0, 0.9));
      this.el.vigDamage.style.opacity = String(U.clamp(data.damageFlash, 0, 0.95));
    }
  }

  SS.UIManager = UIManager;
})(window);

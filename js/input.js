/* ==========================================================================
   Solar Sail — Input Controller (Keyboard, Mouse/Pointer, Touch Buttons)
   ========================================================================== */
(function (root) {
  'use strict';

  const SS = (root.SolarSail = root.SolarSail || {});

  class InputController {
    constructor(canvas) {
      this.canvas = canvas;
      this.keys = new Set();
      this.virtual = {
        left: false,
        right: false,
        sailCCW: false,
        sailCW: false,
        deploy: false,
        furl: false,
        burstPressed: false
      };
      this.pointer = {
        active: false,
        screenX: 0,
        screenY: 0
      };
      this.burstQueued = false;
      this.onPauseToggle = null;
      this.onRestart = null;
      this.onMuteToggle = null;
      this.onFirstGesture = null;

      this._bindEvents();
    }

    _bindEvents() {
      window.addEventListener('keydown', (e) => {
        if (this.onFirstGesture) this.onFirstGesture();
        const code = e.code;

        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyQ', 'KeyE'].includes(code)) {
          e.preventDefault();
        }

        if (!e.repeat) {
          if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
            this.burstQueued = true;
          } else if (code === 'KeyP' || code === 'Escape') {
            if (this.onPauseToggle) this.onPauseToggle();
          } else if (code === 'KeyR') {
            if (this.onRestart) this.onRestart();
          } else if (code === 'KeyM') {
            if (this.onMuteToggle) this.onMuteToggle();
          }
        }
        this.keys.add(code);
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.pointer.active = false;
        this.virtual.left = false;
        this.virtual.right = false;
        this.virtual.deploy = false;
        this.virtual.furl = false;
      });

      // Drag on canvas to steer sail toward pointer
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.onFirstGesture) this.onFirstGesture();
        if (e.button === 0) {
          this.pointer.active = true;
          this.pointer.screenX = e.clientX;
          this.pointer.screenY = e.clientY;
        }
      });

      window.addEventListener('pointermove', (e) => {
        if (!this.pointer.active) return;
        this.pointer.screenX = e.clientX;
        this.pointer.screenY = e.clientY;
      });

      window.addEventListener('pointerup', () => {
        this.pointer.active = false;
      });
    }

    bindTouchButton(el, prop, isBurst) {
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        if (this.onFirstGesture) this.onFirstGesture();
        if (isBurst) {
          this.burstQueued = true;
        } else {
          this.virtual[prop] = true;
        }
      };
      const up = (e) => {
        e.preventDefault();
        if (!isBurst) {
          this.virtual[prop] = false;
        }
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('pointercancel', up);
    }

    getTurn() {
      let t = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.virtual.left) t -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.virtual.right) t += 1;
      return t;
    }

    getSailAdjust() {
      let s = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.virtual.deploy) s += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtual.furl) s -= 1;
      return s;
    }

    getSailRotate() {
      let r = 0;
      if (this.keys.has('KeyQ') || this.virtual.sailCCW) r -= 1;
      if (this.keys.has('KeyE') || this.virtual.sailCW) r += 1;
      return r;
    }

    consumeBurst() {
      if (this.burstQueued) {
        this.burstQueued = false;
        return true;
      }
      return false;
    }
  }

  SS.InputController = InputController;
})(window);

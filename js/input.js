// =====================================================================
// INPUT – keeps track of which keys are pressed.
//
// Two different questions the game asks:
//   isDown('left')     → is the key HELD right now?    (for running)
//   wasPressed('jump') → did the key go down JUST NOW? (for jumping –
//                        holding Space should not jump again and again)
//
// We use e.code ("KeyA", "Space") instead of e.key ("a", " ").
// e.code is the PHYSICAL key position, so WASD works the same on
// a German QWERTZ keyboard and an English QWERTY keyboard.
// =====================================================================

const Input = {
  down: new Set(),    // codes of all keys held right now
  pressed: new Set(), // codes of keys that went down since the last physics step

  // Actions → keys. Want another key for jump? Add its code here.
  bindings: {
    left:    ['ArrowLeft', 'KeyA'],
    right:   ['ArrowRight', 'KeyD'],
    down:    ['ArrowDown', 'KeyS'],
    jump:    ['Space', 'ArrowUp', 'KeyW', 'KeyK'],
    flash:   ['KeyF', 'KeyJ'],
    debug:   ['KeyG'],
    restart: ['KeyR'],
  },

  init() {
    window.addEventListener('keydown', (e) => {
      // Stop the browser from scrolling the page with Space / arrows.
      if (this.isBound(e.code)) e.preventDefault();

      // e.repeat is true when the OS auto-repeats a held key.
      // We only want the very first press.
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });

    // If the window loses focus (Alt+Tab), forget all keys –
    // otherwise she would keep running forever.
    window.addEventListener('blur', () => {
      this.down.clear();
      this.pressed.clear();
    });
  },

  // Is this key used by any action?
  isBound(code) {
    return Object.values(this.bindings).some((codes) => codes.includes(code));
  },

  // Is ANY key of this action held?
  isDown(action) {
    return this.bindings[action].some((code) => this.down.has(code));
  },

  // Did ANY key of this action go down since the last physics step?
  wasPressed(action) {
    return this.bindings[action].some((code) => this.pressed.has(code));
  },

  // Called by main.js after every physics step:
  // "just pressed" is only true for ONE step.
  endStep() {
    this.pressed.clear();
  },
};

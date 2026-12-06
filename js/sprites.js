// =====================================================================
// SPRITES & ANIMATION
//
// A sprite sheet ("strip") is ONE image with all frames side by side:
//
//   [idle][run1][run2]...[run8][rise][apex][fall][land][flash]
//     0     1     2        8     9     10    11    12    13
//
// Every frame is a 48×48 px box. To draw frame number n, we cut out the
// box that starts at x = n × 48 and paste it on the screen.
// Chloé's feet always touch the bottom of the box, her head is centred.
// =====================================================================

const CHLOE_SPRITE = {
  frameWidth: 48,
  frameHeight: 48,

  // Each animation: which frames, how fast (frames per second), loop or not.
  anims: {
    idle: { frames: [0], fps: 1, loop: true },
    run:  { frames: [1, 2, 3, 4, 5, 6, 7, 8], fps: 14, loop: true },
    rise: { frames: [9], fps: 1, loop: true },   // going up in a jump
    apex: { frames: [10], fps: 1, loop: true },  // top of the jump
    fall: { frames: [11], fps: 1, loop: true },  // coming down
    land: { frames: [12], fps: 1, loop: false }, // short crouch after landing
    flash: { frames: [13], fps: 1, loop: true }, // phone held up
  },
};

// ---------------------------------------------------------------------
// ANIMATOR – remembers which animation is playing and for how long,
// and tells us which frame to draw right now.
// ---------------------------------------------------------------------
class Animator {
  constructor(sprite) {
    this.sprite = sprite;
    this.current = 'idle';
    this.time = 0; // seconds since this animation started
  }

  // Switch animation. Only restarts if it's a DIFFERENT one –
  // otherwise the run cycle would restart every single frame.
  play(name) {
    if (name !== this.current) {
      this.current = name;
      this.time = 0;
    }
  }

  // "rate" lets us speed animations up or down
  // (the run cycle plays faster the faster she runs).
  update(dt, rate = 1) {
    this.time += dt * rate;
  }

  // Which frame of the strip should be drawn now?
  frame() {
    const anim = this.sprite.anims[this.current];
    const step = Math.floor(this.time * anim.fps); // how many frames have passed
    if (anim.loop) return anim.frames[step % anim.frames.length];
    return anim.frames[Math.min(step, anim.frames.length - 1)]; // stop on the last one
  }
}

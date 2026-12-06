// =====================================================================
// CAMERA – decides which part of the level is on screen.
//
// cam.x / cam.y = the top-left corner of the screen, in level pixels.
// To draw anything: screenX = worldX - cam.x
// =====================================================================

const Camera = {
  x: 0,
  y: 0,

  // Where the camera WANTS to be: player in the middle,
  // shifted a bit in the direction she's running ("look-ahead").
  targetFor(player) {
    return {
      x: player.x + player.w / 2 - CONFIG.width / 2 + player.facing * CONFIG.camera.lookAhead,
      y: player.y + player.h / 2 - CONFIG.height / 2,
    };
  },

  // Smoothly follow. Each frame we move a fraction of the remaining distance
  // ("lerp" = linear interpolation). The Math.exp part makes it behave the
  // same at 60 or 144 frames per second.
  follow(player, dt) {
    const t = this.targetFor(player);
    const k = 1 - Math.exp(-CONFIG.camera.lerp * dt);
    this.x += (t.x - this.x) * k;
    this.y += (t.y - this.y) * k;
    this.clamp();
  },

  // Jump straight to the player (on start / respawn).
  snapTo(player) {
    const t = this.targetFor(player);
    this.x = t.x;
    this.y = t.y;
    this.clamp();
  },

  // Never show anything outside the level.
  clamp() {
    this.x = Math.max(0, Math.min(this.x, Level.width - CONFIG.width));
    this.y = Math.max(0, Math.min(this.y, Level.height - CONFIG.height));
  },
};

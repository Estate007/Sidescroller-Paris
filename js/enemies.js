// =====================================================================
// ENEMIES – the Paris pigeon.
//
// Every pigeon is a small STATE MACHINE. It is always in exactly ONE
// state, and each state has its own behaviour and its own exits:
//
//   walk ──(sees Chloé)──▶ swoop ──(reached target)──▶ return ──▶ walk
//     │                      │                            │
//     └──── flash / stomp ───┴──────────▶ stunned ◀──────┘
//                                           │
//                         stomped again ────┴──▶ flee (gone)
//                         time over     ────────▶ return
//
// Reading tip: start at update(), it just picks the right function.
// =====================================================================

const PIGEON_SPRITE = {
  frameWidth: 32,
  frameHeight: 32,
  anims: {
    walk:    { frames: [0], fps: 1, loop: true },
    fly:     { frames: [1], fps: 1, loop: true },
    stunned: { frames: [2], fps: 1, loop: true },
  },
};

class Pigeon {
  // (x, y) = top-left of the tile the pigeon starts in
  constructor(x, y) {
    const P = CONFIG.pigeon;
    this.w = P.width;
    this.h = P.height;
    this.x = x + (CONFIG.tileSize - this.w) / 2;
    this.y = y + CONFIG.tileSize - this.h;
    this.home = { x: this.x, y: this.y }; // where it flies back to
    this.vx = 0;
    this.vy = 0;
    this.facing = -1;
    this.onGround = false;
    this.state = 'walk';
    this.stateTime = 0;  // seconds in the current state
    this.cooldown = 1;   // can't swoop again until this reaches 0
    this.target = null;  // where the swoop is aimed
    this.alive = true;   // false → main.js removes it
    this.t = Math.random() * 10; // own clock for little animations
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  // Switch state and reset the state clock.
  setState(name) {
    this.state = name;
    this.stateTime = 0;
  }

  // ---------------------------------------------------------------
  // UPDATE – one step. Just hands over to the current state.
  // ---------------------------------------------------------------
  update(dt, player) {
    this.t += dt;
    this.stateTime += dt;
    this.cooldown -= dt;

    if (this.state === 'walk') this.updateWalk(dt, player);
    else if (this.state === 'swoop') this.updateSwoop(dt);
    else if (this.state === 'return') this.updateReturn(dt);
    else if (this.state === 'stunned') this.updateStunned(dt);
    else if (this.state === 'flee') this.updateFlee(dt);
  }

  // WALK – patrol left/right, turn at walls and edges, watch for Chloé.
  updateWalk(dt, player) {
    const P = CONFIG.pigeon;
    this.vx = this.facing * P.walkSpeed;
    this.vy = Math.min(this.vy + CONFIG.player.gravity * dt, 400);

    // Edge check: is there ground just in front of my feet?
    const frontX = this.facing > 0 ? this.x + this.w + 1 : this.x - 1;
    if (this.onGround && !Physics.groundAt(frontX, this.y + this.h)) {
      this.facing *= -1; // turn around instead of walking off
    }

    const hitWall = Physics.moveX(this, this.vx * dt);
    if (hitWall) this.facing *= -1;
    Physics.moveY(this, this.vy * dt);

    // Spotted Chloé? Lock onto where she is NOW (+ a bit ahead of her)
    // and dive there. Because the target is locked, she can dodge.
    if (this.cooldown <= 0 && this.canSee(player)) {
      this.target = {
        x: player.cx + player.vx * 0.25,
        y: player.cy,
      };
      this.facing = this.target.x > this.cx ? 1 : -1;
      this.setState('swoop');
    }
  }

  // Close enough, roughly at the same height, and not far above us?
  canSee(player) {
    const dx = player.cx - this.cx;
    const dy = player.cy - this.cy;
    return Math.abs(dx) < CONFIG.pigeon.sightRange && dy > -70 && dy < 60;
  }

  // SWOOP – fly straight at the locked target. Birds fly → no tile collisions.
  updateSwoop(dt) {
    const P = CONFIG.pigeon;
    const arrived = this.flyTowards(this.target.x - this.w / 2, this.target.y - this.h / 2, P.swoopSpeed, dt);
    if (arrived || this.stateTime > 1.5) this.setState('return');
  }

  // RETURN – fly back home, then walk again.
  updateReturn(dt) {
    const P = CONFIG.pigeon;
    const arrived = this.flyTowards(this.home.x, this.home.y, P.returnSpeed, dt);
    if (arrived) {
      this.x = this.home.x;
      this.y = this.home.y;
      this.vx = 0;
      this.vy = 0;
      this.cooldown = P.cooldown;
      this.setState('walk');
    }
  }

  // STUNNED – drops like a stone (with gravity + collisions), sits dazed.
  updateStunned(dt) {
    this.vx = approach(this.vx, 0, 400 * dt);
    this.vy = Math.min(this.vy + CONFIG.player.gravity * dt, 400);
    Physics.moveX(this, this.vx * dt);
    Physics.moveY(this, this.vy * dt);

    if (this.y > Level.height + 40) this.alive = false; // fell off the roofs
    if (this.stateTime > CONFIG.flash.stunTime) {
      this.cooldown = CONFIG.pigeon.cooldown;
      this.setState('return');
    }
  }

  // FLEE – stomped while dazed: flaps away up and out of the level.
  updateFlee(dt) {
    this.x += this.facing * 90 * dt;
    this.y -= 160 * dt;
    if (this.stateTime > 2) this.alive = false;
  }

  // Helper: move straight towards (tx, ty) at a given speed.
  // Returns true when we're there.
  flyTowards(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy); // Pythagoras: √(dx² + dy²)
    const step = speed * dt;
    if (dist <= step) {
      this.x = tx;
      this.y = ty;
      return true;
    }
    // dx / dist = "how much of the way is horizontal" (a value -1…1)
    this.vx = (dx / dist) * speed;
    this.vy = (dy / dist) * speed;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.abs(this.vx) > 5) this.facing = this.vx > 0 ? 1 : -1;
    return false;
  }

  // ---------------------------------------------------------------
  // Things that happen TO the pigeon (called by main.js)
  // ---------------------------------------------------------------
  stun() {
    this.vy = Math.min(this.vy, 0); // stop rising, then gravity takes over
    this.setState('stunned');
  }

  flee() {
    this.setState('flee');
  }

  // Can it hurt Chloé right now?
  get dangerous() {
    return this.state === 'walk' || this.state === 'swoop' || this.state === 'return';
  }

  get flying() {
    return this.state === 'swoop' || this.state === 'return' || this.state === 'flee';
  }

  // ---------------------------------------------------------------
  // DRAW
  // ---------------------------------------------------------------
  draw(ctx, cam) {
    const img = Assets.get('pigeon');
    const feetX = Math.round(this.cx - cam.x);
    const feetY = Math.round(this.y + this.h - cam.y);

    if (!img) { // fallback: grey blob
      ctx.fillStyle = '#8A8FA0';
      ctx.fillRect(Math.round(this.x - cam.x), Math.round(this.y - cam.y), this.w, this.h);
      return;
    }

    let frame = 0;
    let bob = 0;
    let flapY = 1;
    if (this.flying) {
      frame = 1;
      flapY = Math.floor(this.t * 12) % 2 ? 1 : 0.8; // fake wing flap: squish every other beat
    } else if (this.state === 'stunned') {
      frame = 2;
    } else {
      bob = Math.floor(this.t * 8) % 2 ? -1 : 0;     // tiny walking hop
    }

    const F = PIGEON_SPRITE.frameWidth;
    ctx.save();
    ctx.translate(feetX, feetY + bob);
    ctx.scale(this.facing, flapY);
    ctx.drawImage(img, frame * F, 0, F, F, -F / 2, -F + 1, F, F); // +1: the outline row sits on the roof
    ctx.restore();

    // Dazed: 3 little stars circling above the head.
    if (this.state === 'stunned') {
      ctx.fillStyle = CONFIG.colors.lamp;
      for (let i = 0; i < 3; i++) {
        const a = this.t * 6 + (i * Math.PI * 2) / 3; // 3 stars, 120° apart
        const sx = feetX + Math.round(Math.cos(a) * 8);
        const sy = feetY - 24 + Math.round(Math.sin(a) * 3);
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
}

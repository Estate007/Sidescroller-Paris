// =====================================================================
// PLAYER – Chloé: movement, jumping, getting hit, animation.
//
// The core idea of ALL platformer physics, in 3 lines:
//   1. speed    changes by acceleration   (vx += ax * dt)
//   2. position changes by speed          (x  += vx * dt)
//   3. if the new position is inside a wall → push her back out
//      (that part lives in physics.js, shared with the pigeons)
//
// "dt" (delta time) = how much time this step covers (1/60 s).
// Multiplying by dt makes "px per second" values work per step.
// =====================================================================

class Player {
  constructor(x, y) {
    this.w = CONFIG.player.width;
    this.h = CONFIG.player.height;
    this.reset(x, y);
  }

  // Put her back at a position with everything zeroed.
  // (x, y) = the top-left of the tile she should stand in.
  reset(x, y) {
    this.x = x + (CONFIG.tileSize - this.w) / 2;
    this.y = y + CONFIG.tileSize - this.h; // feet on the tile below
    this.vx = 0;          // horizontal speed (px/s), + = right
    this.vy = 0;          // vertical speed (px/s), + = DOWN (screen y grows downwards!)
    this.facing = 1;      // 1 = right, -1 = left
    this.onGround = false;
    this.isJumping = false;   // true while rising from a jump (for jump-cut)
    this.prevBottom = this.y + this.h; // where her feet were last step (for stomping)

    // Forgiveness timers (count down to 0)
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dropTimer = 0;

    // Getting hit / using the phone
    this.invincibleTimer = 0; // > 0 → blinking, can't be hurt
    this.hurtTimer = 0;       // > 0 → knocked back, no control
    this.flashTimer = 0;      // > 0 → show the "phone up" pose

    // "Juice": squash & stretch. 1 = normal size.
    this.scaleX = 1;
    this.scaleY = 1;

    // Animation
    this.anim = new Animator(CHLOE_SPRITE);
    this.landTimer = 0; // show the "land" crouch for a moment after landing
  }

  // Centre point – handy for distances and effects.
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  // Called 60× per second by main.js.
  update(dt) {
    const P = CONFIG.player;
    this.prevBottom = this.y + this.h;

    // Count all timers down.
    this.invincibleTimer -= dt;
    this.hurtTimer -= dt;
    this.flashTimer -= dt;
    this.dropTimer -= dt;

    // ---------------------------------------------------------------
    // 1. READ INPUT → which direction does the player want to go?
    // While knocked back, input is ignored for a moment.
    // ---------------------------------------------------------------
    let dir = 0;
    if (this.hurtTimer <= 0) {
      if (Input.isDown('left')) dir -= 1;
      if (Input.isDown('right')) dir += 1;
    }
    if (dir !== 0) this.facing = dir;

    // ---------------------------------------------------------------
    // 2. HORIZONTAL SPEED
    // Holding a direction → accelerate towards top speed.
    // Nothing held → friction slows her down to 0.
    // In the air, both are weaker (less control mid-jump).
    // ---------------------------------------------------------------
    let accel;
    if (dir !== 0) accel = this.onGround ? P.groundAccel : P.airAccel;
    else accel = this.onGround ? P.groundFriction : P.airFriction;
    this.vx = approach(this.vx, dir * P.maxRunSpeed, accel * dt);

    // ---------------------------------------------------------------
    // 3. FORGIVENESS TIMERS
    // Coyote time: while on the ground the timer is full. Walk off a
    //   ledge and it counts down – until it hits 0 you can still jump.
    // Jump buffer: pressing jump fills this timer. If you land while
    //   it's still > 0, the jump happens anyway.
    // ---------------------------------------------------------------
    if (this.onGround) this.coyoteTimer = P.coyoteTime;
    else this.coyoteTimer -= dt;

    if (Input.wasPressed('jump') && this.hurtTimer <= 0) this.jumpBufferTimer = P.jumpBuffer;
    else this.jumpBufferTimer -= dt;

    // ---------------------------------------------------------------
    // 4. DROP THROUGH A BALCONY: hold ↓ and press jump.
    // ---------------------------------------------------------------
    if (this.jumpBufferTimer > 0 && Input.isDown('down') && this.onGround && Physics.isOnBalcony(this)) {
      this.dropTimer = P.dropThroughTime;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.onGround = false;
    }

    // ---------------------------------------------------------------
    // 5. JUMP – needs a (buffered) press AND ground (or coyote time).
    // Negative vy = upwards.
    // ---------------------------------------------------------------
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = -P.jumpVelocity;
      this.isJumping = true;
      this.jumpBufferTimer = 0; // used up
      this.coyoteTimer = 0;     // used up – no double jump
      this.scaleX = 0.85;       // stretch tall and thin on take-off
      this.scaleY = 1.15;
    }

    // ---------------------------------------------------------------
    // 6. VARIABLE JUMP HEIGHT
    // Let go of jump while still rising → cut the upward speed.
    // Tap = small hop, hold = full jump.
    // ---------------------------------------------------------------
    if (this.isJumping && !Input.isDown('jump') && this.vy < 0) {
      this.vy *= P.jumpCut;
      this.isJumping = false;
    }
    if (this.vy >= 0) this.isJumping = false;

    // ---------------------------------------------------------------
    // 7. GRAVITY – stronger when falling, capped at max fall speed.
    // ---------------------------------------------------------------
    const g = this.vy > 0 ? P.gravity * P.fallGravityMult : P.gravity;
    this.vy = Math.min(this.vy + g * dt, P.maxFallSpeed);

    // ---------------------------------------------------------------
    // 8. MOVE + COLLIDE (physics.js). X first, then Y, separately.
    // Doing the axes one at a time makes it easy to know from which
    // side we hit a wall.
    // ---------------------------------------------------------------
    const wasOnGround = this.onGround;
    Physics.moveX(this, this.vx * dt);
    Physics.moveY(this, this.vy * dt);

    // Just landed → squash wide and flat + show the crouch frame.
    if (!wasOnGround && this.onGround) {
      this.scaleX = 1.15;
      this.scaleY = 0.88;
      this.landTimer = 0.1;
    }

    // Squash & stretch slowly return to normal (1).
    const k = Math.min(1, 12 * dt);
    this.scaleX += (1 - this.scaleX) * k;
    this.scaleY += (1 - this.scaleY) * k;

    this.updateAnimation(dt);
  }

  // -------------------------------------------------------------------
  // GETTING HIT – called by main.js when a pigeon touches her.
  // Knocked away from the attacker, short loss of control, then a
  // moment of invincibility (she blinks) so you can't lose all hearts
  // in one second.
  // -------------------------------------------------------------------
  hurt(fromX) {
    const P = CONFIG.player;
    const away = this.cx < fromX ? -1 : 1; // push AWAY from the pigeon
    this.vx = away * P.knockbackX;
    this.vy = -P.knockbackY;
    this.isJumping = false;
    this.hurtTimer = P.hurtControlLock;
    this.invincibleTimer = P.invincibleTime;
  }

  // Jumped on a pigeon → bounce up. Holding jump = higher bounce.
  bounce() {
    const P = CONFIG.player;
    this.vy = -P.jumpVelocity * (Input.isDown('jump') ? 0.95 : 0.6);
    this.isJumping = true;
    this.scaleX = 0.85;
    this.scaleY = 1.15;
  }

  // -------------------------------------------------------------------
  // ANIMATION – pick the right animation from what she's DOING.
  // This is a tiny "state machine": one state at a time, chosen by rules.
  // The ORDER of the checks is the priority: the first match wins.
  // -------------------------------------------------------------------
  updateAnimation(dt) {
    this.landTimer -= dt;
    let rate = 1;

    if (this.flashTimer > 0) {
      this.anim.play('flash');
    } else if (this.hurtTimer > 0) {
      this.anim.play('apex'); // tucked pose = "ouch"
    } else if (!this.onGround) {
      // In the air: the vertical speed decides the pose.
      if (this.vy < -60) this.anim.play('rise');
      else if (this.vy < 60) this.anim.play('apex');
      else this.anim.play('fall');
    } else if (this.landTimer > 0) {
      this.anim.play('land');
    } else if (Math.abs(this.vx) > 10) {
      this.anim.play('run');
      // Run cycle speed follows her real speed → feet don't "skate".
      rate = Math.abs(this.vx) / CONFIG.player.maxRunSpeed;
    } else {
      this.anim.play('idle');
    }

    this.anim.update(dt, rate);
  }

  // -------------------------------------------------------------------
  // DRAW – the sprite.
  // We move the canvas "pen" to her feet (translate), flip it when she
  // looks left (scale -1), then draw the frame so its bottom-centre
  // sits exactly on that point.
  // -------------------------------------------------------------------
  draw(ctx, cam) {
    // Invincible → blink: skip drawing every other 1/16 s.
    if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 16) % 2 === 0) return;

    const img = Assets.get('chloe');
    if (!img) return this.drawGreyBox(ctx, cam); // fallback if the PNG is missing

    const F = CHLOE_SPRITE.frameWidth;
    const frame = this.anim.frame();

    // Her feet: bottom-centre of the hitbox, in screen pixels.
    const feetX = Math.round(this.cx - cam.x);
    const feetY = Math.round(this.y + this.h - cam.y);

    ctx.save();                   // remember the normal canvas settings
    ctx.translate(feetX, feetY);  // (0,0) is now at her feet
    ctx.scale(this.facing * this.scaleX, this.scaleY); // facing -1 = mirror
    ctx.drawImage(
      img,
      frame * F, 0, F, F,         // which box to cut out of the strip
      -F / 2, -F, F, F            // where to put it: centred, standing on (0,0)
    );
    ctx.restore();                // back to normal (no flip, no move)
  }

  // -------------------------------------------------------------------
  // DRAW (fallback) – the old "grey box" Chloé made of rectangles.
  // -------------------------------------------------------------------
  drawGreyBox(ctx, cam) {
    const C = CONFIG.colors;
    const w = Math.round(this.w * this.scaleX);
    const h = Math.round(this.h * this.scaleY);
    const x = Math.round(this.cx - w / 2 - cam.x);
    const y = Math.round(this.y + this.h - h - cam.y);

    const part = (color, fromTop, toTop, inset = 0) => {
      ctx.fillStyle = color;
      const y0 = y + Math.round(h * fromTop);
      const y1 = y + Math.round(h * toTop);
      ctx.fillRect(x + inset, y0, w - inset * 2, y1 - y0);
    };
    part('#17181C', 0.32, 0.62);    // turtleneck
    part('#3E5A86', 0.62, 0.92, 1); // jeans
    part(C.white, 0.92, 1.0);       // sneakers
    ctx.fillStyle = '#0B0B0E';      // the bob
    ctx.fillRect(x - 1, y, w + 2, Math.round(h * 0.34));
    ctx.fillStyle = '#EAC8B0';      // face
    const faceW = Math.round(w * 0.45);
    ctx.fillRect(this.facing === 1 ? x + w - faceW : x, y + Math.round(h * 0.13), faceW, Math.round(h * 0.17));
  }
}

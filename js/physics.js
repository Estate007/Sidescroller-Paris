// =====================================================================
// PHYSICS – moving a box through the tile grid without going into walls.
//
// Used by Chloé AND the pigeons. Writing it once and sharing it is
// better than copying the same code into every character:
// fix a bug here → it's fixed for everyone.
//
// A "body" is any object with: x, y, w, h, vx, vy, onGround
// (and optionally dropTimer for falling through balconies).
// =====================================================================

const Physics = {
  // -------------------------------------------------------------------
  // HORIZONTAL – after moving, check the tiles at the leading edge
  // (right edge when moving right, left edge when moving left).
  // If one is solid, place the body exactly against it and stop.
  // Returns true if we hit a wall (pigeons use that to turn around).
  // -------------------------------------------------------------------
  moveX(body, dx) {
    const T = CONFIG.tileSize;
    body.x += dx;

    // Which tile rows does the body cover? (-0.01 so standing exactly
    // on a tile edge doesn't count the next row.)
    const top = Math.floor(body.y / T);
    const bottom = Math.floor((body.y + body.h - 0.01) / T);

    if (dx > 0) {
      const col = Math.floor((body.x + body.w - 0.01) / T);
      for (let row = top; row <= bottom; row++) {
        if (Level.isSolid(col, row)) {
          body.x = col * T - body.w; // right edge touches the wall's left side
          body.vx = 0;
          return true;
        }
      }
    } else if (dx < 0) {
      const col = Math.floor(body.x / T);
      for (let row = top; row <= bottom; row++) {
        if (Level.isSolid(col, row)) {
          body.x = (col + 1) * T;    // left edge touches the wall's right side
          body.vx = 0;
          return true;
        }
      }
    }
    return false;
  },

  // -------------------------------------------------------------------
  // VERTICAL – floors, ceilings and one-way balconies.
  // -------------------------------------------------------------------
  moveY(body, dy) {
    const T = CONFIG.tileSize;
    const oldBottom = body.y + body.h; // where the feet were BEFORE moving
    body.y += dy;
    body.onGround = false;

    const left = Math.floor(body.x / T);
    const right = Math.floor((body.x + body.w - 0.01) / T);

    if (dy > 0) {
      // Falling: check the tile row under the feet.
      const row = Math.floor((body.y + body.h - 0.01) / T);
      const tileTop = row * T;

      for (let col = left; col <= right; col++) {
        const solid = Level.isSolid(col, row);

        // A balcony only catches you if:
        //  - your feet were ABOVE its top before this step (coming from above)
        //  - and you're not dropping through on purpose.
        const balcony =
          Level.isOneWay(col, row) && oldBottom <= tileTop + 0.01 && !(body.dropTimer > 0);

        if (solid || balcony) {
          body.y = tileTop - body.h; // feet exactly on top of the tile
          body.vy = 0;
          body.onGround = true;
          return;
        }
      }
    } else if (dy < 0) {
      // Rising: check the row at the head. Balconies are ignored here –
      // that's what makes them "one-way".
      const row = Math.floor(body.y / T);
      for (let col = left; col <= right; col++) {
        if (Level.isSolid(col, row)) {
          body.y = (row + 1) * T; // head bonks the ceiling
          body.vy = 0;
          body.isJumping = false;
          return;
        }
      }
    }
  },

  // Is there ground (solid or balcony) directly under this x position?
  groundAt(x, feetY) {
    const T = CONFIG.tileSize;
    const col = Math.floor(x / T);
    const row = Math.floor((feetY + 1) / T);
    return Level.isSolid(col, row) || Level.isOneWay(col, row);
  },

  // Is the body standing on a balcony (and not on solid ground)?
  isOnBalcony(body) {
    const T = CONFIG.tileSize;
    const row = Math.floor((body.y + body.h + 1) / T);
    const left = Math.floor(body.x / T);
    const right = Math.floor((body.x + body.w - 0.01) / T);
    let balcony = false;
    for (let col = left; col <= right; col++) {
      if (Level.isSolid(col, row)) return false;
      if (Level.isOneWay(col, row)) balcony = true;
    }
    return balcony;
  },
};

// Do two boxes overlap? (AABB = "axis-aligned bounding box":
// a rectangle that isn't rotated. The fastest collision check there is.)
function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Move a value towards a target by at most "step". Never overshoots.
// approach(0, 160, 25) → 25     approach(150, 160, 25) → 160
function approach(value, target, step) {
  if (value < target) return Math.min(value + step, target);
  if (value > target) return Math.max(value - step, target);
  return value;
}

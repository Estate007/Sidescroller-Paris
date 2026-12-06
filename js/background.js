// =====================================================================
// BACKGROUND – the parallax layers behind the playfield.
//
// Parallax = layers far away move slower than layers close by.
// That's what makes a flat 2D game feel deep.
//
//   sky   → doesn't move at all
//   far   → moves at 15 % of the camera speed (skyline + Eiffel Tower)
//   mid   → moves at 40 %                     (rooftops with windows)
//   level → moves at 100 %                    (where Chloé runs)
//
// Trick: each layer is drawn ONCE into an invisible "offscreen" canvas
// when the game starts. Every frame we just copy that picture to the
// screen. Copying one picture is much faster than drawing 300 rectangles.
// =====================================================================

const Background = {
  far: null, // offscreen canvas
  mid: null, // offscreen canvas

  init() {
    const PX = CONFIG.parallax;
    // Use the painted PNG if it loaded, otherwise the layer we draw in code.
    // Then bake the depth tint into it ONCE (not every frame – that's cheaper).
    const far = Assets.get('bgFar') || this.makeFarLayer();
    const mid = Assets.get('bgMid') || this.makeMidLayer();
    this.far = this.tinted(far, PX.farTintColor, PX.farTint);
    this.mid = this.tinted(mid, PX.midTintColor, PX.midTint);
  },

  // Returns a copy of an image with a colour laid over it.
  // 'source-atop' = "only paint where the image already has pixels",
  // so the transparent sky around the rooftops stays transparent.
  tinted(img, color, amount) {
    const c = this.makeCanvas(img.width, img.height);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = amount;
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  },

  // Seeded random: gives the SAME "random" numbers every time you reload,
  // so the skyline doesn't change on every F5. (You don't need to
  // understand the maths inside – it's a standard recipe called mulberry32.)
  seededRandom(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },

  // Creates an invisible canvas we can draw on.
  makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  },

  makeFarLayer() {
    const W = 640, H = CONFIG.height;
    const c = this.makeCanvas(W, H);
    const g = c.getContext('2d');
    const rnd = this.seededRandom(7);
    const base = 250; // the "ground line" of the skyline

    g.fillStyle = '#7A7FA0'; // hazy blue-violet: far things lose contrast

    // Rows of distant buildings with random widths and heights.
    let x = 0;
    while (x < W) {
      const w = 18 + Math.floor(rnd() * 40);
      const h = 14 + Math.floor(rnd() * 34);
      g.fillRect(x, base - h, w, h + (H - base));
      x += w;
    }

    // A tiny Eiffel Tower, built from stacked rectangles.
    const ex = 470; // its x position on this layer
    g.fillStyle = '#6E7394';
    g.fillRect(ex - 1, base - 120, 2, 20);   // antenna + top
    g.fillRect(ex - 3, base - 100, 6, 30);
    g.fillRect(ex - 6, base - 70, 12, 4);    // 2nd platform
    g.fillRect(ex - 5, base - 66, 10, 30);
    g.fillRect(ex - 12, base - 36, 24, 4);   // 1st platform
    g.fillRect(ex - 12, base - 32, 6, 32);   // left leg
    g.fillRect(ex + 6, base - 32, 6, 32);    // right leg
    return c;
  },

  makeMidLayer() {
    const W = 640, H = CONFIG.height;
    const c = this.makeCanvas(W, H);
    const g = c.getContext('2d');
    const rnd = this.seededRandom(42);
    const C = CONFIG.colors;

    let x = 0;
    while (x < W) {
      const w = 40 + Math.floor(rnd() * 50);
      const top = 200 + Math.floor(rnd() * 45);

      // Building body
      g.fillStyle = '#4B556B';
      g.fillRect(x, top, w, H - top);

      // Mansard roof: a darker band on top
      g.fillStyle = '#39425A';
      g.fillRect(x, top, w, 8);

      // Chimney pots
      const pots = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < pots; i++) {
        g.fillStyle = C.brickDark;
        g.fillRect(x + 6 + i * 6, top - 6, 3, 6);
      }

      // Windows: a grid, some lit
      for (let wy = top + 14; wy < H - 10; wy += 14) {
        for (let wx = x + 5; wx < x + w - 6; wx += 9) {
          g.fillStyle = rnd() < 0.25 ? C.lamp : '#333B50';
          g.fillRect(wx, wy, 4, 6);
        }
      }
      x += w + 2; // 2 px gap between buildings
    }
    return c;
  },

  draw(ctx, cam) {
    const W = CONFIG.width, H = CONFIG.height;

    // 1. Sky: a vertical gradient (the Amiga "copper bar" idea, in full colour).
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1B2440');
    sky.addColorStop(0.45, '#4B4F78');
    sky.addColorStop(0.75, CONFIG.colors.dawn);
    sky.addColorStop(1, '#F3C9A0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 2. + 3. The two scrolling layers (already tinted in init()).
    const PX = CONFIG.parallax;
    this.drawRepeating(ctx, this.far, cam.x * PX.far, PX.farOffsetY);
    this.drawRepeating(ctx, this.mid, cam.x * PX.mid, PX.midOffsetY);
  },

  // Draws a layer side by side as often as needed to fill the screen.
  // "% layer.width" makes the offset wrap around → endless scrolling.
  // Every layer stands on the bottom edge of the screen.
  drawRepeating(ctx, layer, scrollX, offsetY = 0) {
    const y = CONFIG.height - layer.height + offsetY;
    let offset = -(Math.round(scrollX) % layer.width);
    if (offset > 0) offset -= layer.width;
    for (let x = offset; x < CONFIG.width; x += layer.width) {
      ctx.drawImage(layer, x, y);
    }
  },
};

// =====================================================================
// LEVEL – the map, what each tile is, and how tiles are drawn.
//
// The level is drawn as TEXT. Every character is one 16×16 tile:
//
//   .  empty air
//   #  roof / building   (solid: you can't walk through it)
//   H  chimney           (solid)
//   =  balcony           (one-way: jump up THROUGH it, land ON it)
//   C  croissant         (pickup)
//   b  pigeon            (enemy – see enemies.js)
//   P  player start
//   F  goal flag
//
// Every row must have the same length. Edit it like a drawing!
// 120 columns × 23 rows = 1920 × 368 px.
// =====================================================================

const LEVEL_1_1 = [
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '......................................................................C.................................................',
  '........................................................................................................................',
  '..............................................................C.....=====..................................C............',
  '...................................C..........................b............................................b............',
  '............................................................======......................................=======.........',
  '....................C............=====..........................................C.......................................',
  '....................................................C...................................................................',
  '..................=====...C.............HH...............===.............C....=====..............C......................',
  '............HH..........................HH.........===...............................................HH.................',
  '............HH..........................HH............................................HHH............HH............C....',
  '...P........HH....b................b....HH....b.....................................b.HHH............HH.........b....F..',
  '#########################....#####################.....################.....####################....####################',
  '#########################....#####################.....################.....####################....####################',
  '#########################....#####################.....################.....####################....####################',
  '#########################....#####################.....################.....####################....####################',
  '#########################....#####################.....################.....####################....####################',
  '#########################....#####################.....################.....####################....####################',
];

const Level = {
  grid: [],       // 2D array: grid[row][col] = one character
  depth: [],      // how many solid tiles are directly above each tile (for drawing)
  cols: 0,
  rows: 0,
  width: 0,       // in px
  height: 0,      // in px
  start: { x: 0, y: 0 },
  croissants: [], // { x, y, collected }
  pigeonSpawns: [], // { x, y } – main.js creates a Pigeon at each
  goal: null,     // { x, y, w, h }

  // Turn the text map into data the game can use.
  load(map) {
    const T = CONFIG.tileSize;
    this.rows = map.length;
    this.cols = map[0].length;
    this.width = this.cols * T;
    this.height = this.rows * T;
    this.grid = [];
    this.croissants = [];
    this.pigeonSpawns = [];
    this.goal = null;

    for (let row = 0; row < this.rows; row++) {
      // "split('')" turns a string into an array of single characters.
      const line = map[row].split('');

      for (let col = 0; col < this.cols; col++) {
        const ch = line[col];

        // Special characters are not tiles – we remember their position
        // and replace them with empty air.
        if (ch === 'P') {
          this.start = { x: col * T, y: row * T };
          line[col] = '.';
        } else if (ch === 'C') {
          this.croissants.push({ x: col * T + 2, y: row * T + 2, w: 12, h: 12, collected: false });
          line[col] = '.';
        } else if (ch === 'b') {
          this.pigeonSpawns.push({ x: col * T, y: row * T });
          line[col] = '.';
        } else if (ch === 'F') {
          this.goal = { x: col * T + 4, y: row * T - 16, w: 12, h: 32 };
          line[col] = '.';
        }
      }
      this.grid.push(line);
    }

    // Pre-calculate "depth" once, so drawing stays fast:
    // depth 0 = top surface (zinc), deeper = building façade.
    // Only roof tiles (#) count – a chimney on top doesn't turn the roof into a wall.
    this.depth = this.grid.map((line, row) =>
      line.map((ch, col) => {
        let d = 0;
        while (row - d - 1 >= 0 && this.grid[row - d - 1][col] === '#') d++;
        return d;
      })
    );
  },

  // What is at this grid position?
  tileAt(col, row) {
    // Left and right of the level: invisible walls.
    if (col < 0 || col >= this.cols) return '#';
    // Above and below the level: air (so you can fall out → respawn).
    if (row < 0 || row >= this.rows) return '.';
    return this.grid[row][col];
  },

  isSolid(col, row) {
    const t = this.tileAt(col, row);
    return t === '#' || t === 'H';
  },

  isOneWay(col, row) {
    return this.tileAt(col, row) === '=';
  },

  // ------------------------------------------------------------------
  // DRAWING
  // ------------------------------------------------------------------
  draw(ctx, cam, time) {
    const T = CONFIG.tileSize;
    const C = CONFIG.colors;

    // CULLING: only draw the tiles that are on screen.
    // 120×23 = 2760 tiles, but only ~41×24 are visible at once.
    const firstCol = Math.max(0, Math.floor(cam.x / T));
    const lastCol = Math.min(this.cols - 1, Math.floor((cam.x + CONFIG.width) / T));
    const firstRow = Math.max(0, Math.floor(cam.y / T));
    const lastRow = Math.min(this.rows - 1, Math.floor((cam.y + CONFIG.height) / T));

    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const t = this.grid[row][col];
        if (t === '.') continue;

        // World position → screen position: subtract the camera.
        const x = col * T - Math.round(cam.x);
        const y = row * T - Math.round(cam.y);

        if (t === '#') this.drawRoof(ctx, x, y, col, row, C);
        else if (t === 'H') this.drawChimney(ctx, x, y, col, row, C);
        else if (t === '=') this.drawBalcony(ctx, x, y, C);
      }
    }

    this.drawCroissants(ctx, cam, time);
    this.drawGoal(ctx, cam, time);
  },

  drawRoof(ctx, x, y, col, row, C) {
    const T = CONFIG.tileSize;
    const d = this.depth[row][col];

    if (d === 0) {
      // Top surface: zinc with a bright edge and standing seams.
      ctx.fillStyle = C.zinc;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = C.zincLight;
      ctx.fillRect(x, y + 1, T, 2);
      ctx.fillStyle = C.zincDark;
      ctx.fillRect(x + 7, y + 3, 1, T - 3);
      // Dark outline on top: separates "where you can stand" from the background.
      ctx.fillStyle = C.night;
      ctx.fillRect(x, y, T, 1);
    } else if (d === 1) {
      // Second row: darker zinc (the slope of the mansard roof).
      ctx.fillStyle = C.zincDark;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = C.zinc;
      ctx.fillRect(x + 7, y, 1, T);
    } else {
      // Everything below: limestone façade with a few windows.
      ctx.fillStyle = C.stone;
      ctx.fillRect(x, y, T, T);
      ctx.fillStyle = C.stoneDark;
      ctx.fillRect(x, y + T - 1, T, 1); // stone joint

      // A window on every 3rd column, every 2nd row.
      if (col % 3 === 1 && d % 2 === 0) {
        // A cheap "random" that is always the same for the same tile.
        const lit = (col * 7 + row * 13) % 5 < 2;
        ctx.fillStyle = lit ? C.lamp : '#2A3240';
        ctx.fillRect(x + 4, y + 2, 8, 12);
      }
    }
  },

  drawChimney(ctx, x, y, col, row, C) {
    const T = CONFIG.tileSize;
    ctx.fillStyle = C.brick;
    ctx.fillRect(x, y, T, T);
    ctx.fillStyle = C.brickDark;
    ctx.fillRect(x, y + 7, T, 1);   // brick lines
    ctx.fillRect(x, y + 15, T, 1);
    ctx.fillRect(x + ((row % 2) ? 4 : 11), y, 1, 7);

    // Top of the chimney: a little cap with a dark outline.
    if (!this.isSolid(col, row - 1)) {
      ctx.fillStyle = C.brickDark;
      ctx.fillRect(x - 1, y, T + 2, 3);
      ctx.fillStyle = C.night;
      ctx.fillRect(x - 1, y, T + 2, 1);
    }
  },

  drawBalcony(ctx, x, y, C) {
    const T = CONFIG.tileSize;
    ctx.fillStyle = C.iron;
    ctx.fillRect(x, y, T, 3);        // top rail = the part you stand on
    ctx.fillRect(x, y + 12, T, 2);   // bottom rail
    for (let i = 1; i < T; i += 4) { // balusters
      ctx.fillRect(x + i, y + 3, 1, 9);
    }
    ctx.fillStyle = '#4A4F5A';
    ctx.fillRect(x, y, T, 1);        // highlight on top
  },

  // A tiny pixel drawing. Each letter is one pixel:
  // "." = transparent, "a" = dark crust, "b" = golden.
  CROISSANT_PIXELS: [
    '..aaaa..',
    '.abbbba.',
    'abbabbba',
    'bba..abb',
    'ba....ab',
  ],

  drawCroissants(ctx, cam, time) {
    const C = CONFIG.colors;
    for (const c of this.croissants) {
      if (c.collected) continue;
      // Gentle floating: sine wave, 2 px up and down.
      const bob = Math.round(Math.sin(time * 4 + c.x) * 2);
      const S = 2; // draw every pixel of the map as a 2×2 block
      const sx = c.x - 2 - Math.round(cam.x);  // 8 px × 2 = 16 wide, centred on the 12 px hitbox
      const sy = c.y + 1 + bob - Math.round(cam.y);

      this.CROISSANT_PIXELS.forEach((line, py) => {
        line.split('').forEach((p, px) => {
          if (p === '.') return;
          ctx.fillStyle = p === 'a' ? C.brass : C.lamp;
          ctx.fillRect(sx + px * S, sy + py * S, S, S);
        });
      });
    }
  },

  drawGoal(ctx, cam, time) {
    if (!this.goal) return;
    const C = CONFIG.colors;
    const g = this.goal;
    const x = g.x - Math.round(cam.x);
    const y = g.y - Math.round(cam.y);
    ctx.fillStyle = C.iron;
    ctx.fillRect(x, y, 2, g.h);                    // pole
    const wave = Math.round(Math.sin(time * 6)) ;  // flag flutters by 1 px
    ctx.fillStyle = C.lamp;
    ctx.fillRect(x + 2, y + 1 + wave, 10, 7);      // flag
  },
};

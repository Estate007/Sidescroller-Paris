// =====================================================================
// MAIN – sets everything up and runs the game loop.
//
// Every game is the same loop, forever:
//   1. UPDATE  – move things, check collisions, count points
//   2. RENDER  – draw everything at its new position
//   3. repeat  (~60 times per second)
// =====================================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;

// Everything the game needs to remember between frames.
const game = {
  player: null,
  pigeons: [],
  hearts: 3,
  flashCharge: 4,   // can be fractional: 2.5 = two full segments + half
  flashFx: 0,       // > 0 while the light cone is visible
  checkpoint: null, // last safe spot to respawn after falling
  score: 0,
  collected: 0,
  popups: [],       // floating "+100" texts
  shake: 0,         // > 0 → screen shakes
  time: 0,          // seconds since start (for animations)
  state: 'play',    // 'play', 'clear' or 'gameover'
  debug: false,     // toggle with G
  fps: 60,
};

// ---------------------------------------------------------------------
// CRISP SCALING
// Scale the 640×360 canvas by the biggest WHOLE number that fits the
// window. ×2.5 would make some pixels 2 wide and some 3 wide → ugly.
// ---------------------------------------------------------------------
function resize() {
  const scale = Math.max(1, Math.floor(Math.min(
    window.innerWidth / CONFIG.width,
    window.innerHeight / CONFIG.height
  )));
  canvas.style.width = CONFIG.width * scale + 'px';
  canvas.style.height = CONFIG.height * scale + 'px';
  ctx.imageSmoothingEnabled = false;
}

// ---------------------------------------------------------------------
// START / RESTART
// ---------------------------------------------------------------------
function startLevel() {
  Level.load(LEVEL_1_1);
  game.player = new Player(Level.start.x, Level.start.y);
  // One Pigeon object per "b" in the map. map() turns a list of
  // positions into a list of pigeons.
  game.pigeons = Level.pigeonSpawns.map((s) => new Pigeon(s.x, s.y));
  game.hearts = CONFIG.player.maxHearts;
  game.flashCharge = CONFIG.flash.maxCharge;
  game.checkpoint = { x: Level.start.x, y: Level.start.y };
  game.score = 0;
  game.collected = 0;
  game.popups = [];
  game.state = 'play';
  Camera.snapTo(game.player);
}

function addScore(points, x, y) {
  game.score += points;
  game.popups.push({ x, y, text: '+' + points, life: 0.8 });
}

// ---------------------------------------------------------------------
// LOSING A HEART
// ---------------------------------------------------------------------
function hurtPlayer(fromX) {
  const p = game.player;
  if (game.state !== 'play') return;
  if (p.invincibleTimer > 0) return; // still blinking → safe
  game.hearts--;
  game.shake = 0.25;
  if (game.hearts <= 0) {
    game.state = 'gameover';
    return;
  }
  p.hurt(fromX);
}

// Remember a safe spot: standing on solid roof with roof on both sides.
function updateCheckpoint() {
  const p = game.player;
  if (!p.onGround) return;
  const T = CONFIG.tileSize;
  const col = Math.floor(p.cx / T);
  const row = Math.floor((p.y + p.h + 1) / T); // the tile under her feet
  if (Level.isSolid(col - 1, row) && Level.isSolid(col, row) && Level.isSolid(col + 1, row)) {
    game.checkpoint = { x: col * T, y: (row - 1) * T };
  }
}

// ---------------------------------------------------------------------
// THE PHONE FLASH
// A box in front of Chloé. Every pigeon inside it gets dazzled.
// ---------------------------------------------------------------------
function flashArea() {
  const p = game.player;
  const F = CONFIG.flash;
  return {
    x: p.facing > 0 ? p.cx - 8 : p.cx - F.range, // a little behind her too
    y: p.y + 4 - F.height / 2,
    w: F.range + 8,
    h: F.height,
  };
}

function tryFlash() {
  if (game.flashCharge < 1) return; // battery empty
  game.flashCharge -= 1;
  game.flashFx = 0.18;
  game.player.flashTimer = 0.25;

  const area = flashArea();
  for (const pig of game.pigeons) {
    if (pig.dangerous && overlaps(area, pig)) {
      pig.stun();
      addScore(CONFIG.score.stun, pig.x, pig.y - 10);
    }
  }
}

// ---------------------------------------------------------------------
// CHLOÉ vs PIGEONS
// The order of the checks matters – read it like a decision tree.
// ---------------------------------------------------------------------
function checkPigeons() {
  const p = game.player;
  for (const pig of game.pigeons) {
    if (!pig.alive || pig.state === 'flee' || !overlaps(p, pig)) continue;

    // "Stomp" = she's falling AND her feet were above the pigeon's head last step.
    const stomp = p.vy > 0 && p.prevBottom <= pig.y + 6;

    if (pig.state === 'stunned') {
      // Dazed pigeon: jump on it to vault off (the "dash" in flash & dash).
      // Touching it from the side does nothing – it's harmless now.
      // The 0.6 s wait stops the stomp-bounce from landing on it again
      // straight away (that would remove every pigeon with one jump).
      if (stomp && pig.stateTime > 0.6) {
        pig.flee();
        p.bounce();
        addScore(CONFIG.score.vault, pig.x, pig.y - 10);
      }
    } else if (stomp && !pig.flying) {
      // Walking pigeon, landed on from above: it gets dazed.
      pig.stun();
      p.bounce();
      addScore(CONFIG.score.stomp, pig.x, pig.y - 10);
    } else if (pig.dangerous) {
      hurtPlayer(pig.cx);
    }
  }
}

// ---------------------------------------------------------------------
// UPDATE – one physics step of 1/60 s
// ---------------------------------------------------------------------
function update(dt) {
  game.time += dt;
  game.shake = Math.max(0, game.shake - dt);
  game.flashFx = Math.max(0, game.flashFx - dt);

  if (Input.wasPressed('debug')) game.debug = !game.debug;
  if (Input.wasPressed('restart')) startLevel();

  if (game.state === 'play') {
    const p = game.player;

    // Flash battery refills slowly.
    game.flashCharge = Math.min(CONFIG.flash.maxCharge, game.flashCharge + dt / CONFIG.flash.rechargeTime);
    if (Input.wasPressed('flash')) tryFlash();

    p.update(dt);
    for (const pig of game.pigeons) pig.update(dt, p);
    game.pigeons = game.pigeons.filter((pig) => pig.alive); // remove the gone ones

    checkPigeons();
    updateCheckpoint();

    // Fell off the roofs → lose a heart, back to the last safe spot.
    if (p.y > Level.height + 40 && game.state === 'play') {
      game.hearts--;
      if (game.hearts <= 0) {
        game.state = 'gameover';
      } else {
        p.reset(game.checkpoint.x, game.checkpoint.y);
        p.invincibleTimer = CONFIG.player.invincibleTime;
        Camera.snapTo(p);
      }
    }

    // Collect croissants.
    for (const c of Level.croissants) {
      if (!c.collected && overlaps(p, c)) {
        c.collected = true;
        game.collected++;
        addScore(CONFIG.score.croissant, c.x, c.y);
      }
    }

    // Reached the flag?
    if (Level.goal && overlaps(p, Level.goal)) {
      game.state = 'clear';
      game.score += CONFIG.score.goal;
    }

    Camera.follow(p, dt);
  }

  // Popups float up and fade out, then get removed.
  for (const pop of game.popups) {
    pop.y -= 24 * dt;
    pop.life -= dt;
  }
  game.popups = game.popups.filter((pop) => pop.life > 0);
}

// ---------------------------------------------------------------------
// RENDER – draw back to front (like layers in Photoshop).
// ---------------------------------------------------------------------
function render() {
  // Screen shake: move the whole world by a few random pixels.
  // The HUD is drawn after ctx.restore(), so it stays still.
  ctx.save();
  if (game.shake > 0) {
    const s = 3 * (game.shake / 0.25);
    ctx.translate(Math.round((Math.random() - 0.5) * s * 2), Math.round((Math.random() - 0.5) * s * 2));
  }

  Background.draw(ctx, Camera);        // sky, far skyline, mid roofs
  Level.draw(ctx, Camera, game.time);  // tiles, croissants, flag
  for (const pig of game.pigeons) pig.draw(ctx, Camera);
  game.player.draw(ctx, Camera);       // Chloé
  drawFlash();
  drawPopups();
  ctx.restore();

  drawHUD();
  if (game.debug) drawDebug();
}

// The light cone + a short white screen flash.
// 'lighter' = additive blending: colours ADD up, so light looks like light.
function drawFlash() {
  if (game.flashFx <= 0) return;
  const p = game.player;
  const F = CONFIG.flash;
  const a = game.flashFx / 0.18; // 1 → 0 as it fades

  const px = Math.round(p.cx + p.facing * 13 - Camera.x); // the phone
  const py = Math.round(p.y + 2 - Camera.y);
  const far = px + p.facing * F.range;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255, 236, 200, ${0.35 * a})`;
  ctx.beginPath();            // a triangle: phone → far top → far bottom
  ctx.moveTo(px, py);
  ctx.lineTo(far, py - F.height / 2);
  ctx.lineTo(far, py + F.height / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * a})`;
  ctx.fillRect(px - 3, py - 3, 7, 7); // the bright burst at the phone
  ctx.restore();

  ctx.fillStyle = `rgba(255, 255, 255, ${0.18 * a})`; // whole screen blinks
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
}

// Text with a hard 1-px shadow, like the HUD on the mood board.
function text(str, x, y, color = CONFIG.colors.white, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = '#0B0B0E';
  ctx.fillText(str, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawPopups() {
  ctx.font = '8px Silkscreen, monospace';
  ctx.textBaseline = 'top';
  for (const pop of game.popups) {
    ctx.globalAlpha = Math.min(1, pop.life * 2); // fade out in the last half second
    text(pop.text, Math.round(pop.x - Camera.x), Math.round(pop.y - Camera.y));
  }
  ctx.globalAlpha = 1;
}

// A pixel heart, drawn from a tiny map, 2× size.
const HEART_PIXELS = [
  '.##.##.',
  '#######',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
];

function drawHeart(x, y, full) {
  HEART_PIXELS.forEach((line, py) => {
    line.split('').forEach((ch, px) => {
      if (ch === '.') return;
      ctx.fillStyle = '#0B0B0E';                 // shadow
      ctx.fillRect(x + px * 2 + 1, y + py * 2 + 1, 2, 2);
      ctx.fillStyle = full ? '#E0504A' : '#3B4656';
      ctx.fillRect(x + px * 2, y + py * 2, 2, 2);
    });
  });
  if (full) {                                    // tiny highlight
    ctx.fillStyle = '#F6A39A';
    ctx.fillRect(x + 2, y + 2, 2, 2);
  }
}

function drawHUD() {
  const C = CONFIG.colors;
  ctx.font = '8px Silkscreen, monospace';
  ctx.textBaseline = 'top';

  // --- Top left: hearts + flash battery ---
  for (let i = 0; i < CONFIG.player.maxHearts; i++) {
    drawHeart(12 + i * 17, 10, i < game.hearts);
  }
  text('FLASH', 12, 28);
  for (let i = 0; i < CONFIG.flash.maxCharge; i++) {
    const x = 46 + i * 12;
    const fill = Math.max(0, Math.min(1, game.flashCharge - i)); // 0…1 for this segment
    ctx.fillStyle = '#0B0B0E';
    ctx.fillRect(x + 1, 30, 10, 5);
    ctx.fillStyle = '#3B4656';
    ctx.fillRect(x, 29, 10, 5);
    ctx.fillStyle = fill >= 1 ? C.white : '#8A93A6';
    ctx.fillRect(x, 29, Math.round(10 * fill), 5);
  }

  // --- Top right: score, croissants, level ---
  const R = CONFIG.width - 12;
  text('SCORE ' + String(game.score).padStart(6, '0'), R, 10, C.lamp, 'right');
  text('CROISSANTS ' + game.collected + '/' + Level.croissants.length, R, 22, C.white, 'right');
  text('1-1 LES TOITS', R, 34, '#AEB6C8', 'right');

  // Controls hint for the first 8 seconds.
  if (game.time < 8) {
    text('ARROWS MOVE   SPACE JUMP   F FLASH   DOWN+SPACE DROP   G DEBUG   R RESTART',
      CONFIG.width / 2, CONFIG.height - 18, C.white, 'center');
  }

  if (game.state === 'clear') banner('NIVEAU TERMINE !', 'PRESS R TO PLAY AGAIN', C.lamp);
  if (game.state === 'gameover') banner('GAME OVER', 'PRESS R TO TRY AGAIN', '#E0504A');
}

function banner(title, sub, color) {
  ctx.fillStyle = 'rgba(14,17,24,0.78)';
  ctx.fillRect(0, CONFIG.height / 2 - 26, CONFIG.width, 52);
  ctx.font = '16px Silkscreen, monospace';
  text(title, CONFIG.width / 2, CONFIG.height / 2 - 16, color, 'center');
  ctx.font = '8px Silkscreen, monospace';
  text(sub, CONFIG.width / 2, CONFIG.height / 2 + 6, CONFIG.colors.white, 'center');
}

// Debug view: hitboxes, flash area, tile grid and the numbers behind the "feel".
function drawDebug() {
  const T = CONFIG.tileSize;
  const p = game.player;
  const box = (b, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(b.x - Camera.x) + 0.5, Math.round(b.y - Camera.y) + 0.5, b.w - 1, b.h - 1);
  };

  // Tile grid
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  const offX = -Math.round(Camera.x) % T;
  const offY = -Math.round(Camera.y) % T;
  for (let x = offX; x < CONFIG.width; x += T) ctx.fillRect(x, 0, 1, CONFIG.height);
  for (let y = offY; y < CONFIG.height; y += T) ctx.fillRect(0, y, CONFIG.width, 1);

  box(p, '#7FD6A0');
  box(flashArea(), 'rgba(255,236,200,0.5)');
  for (const pig of game.pigeons) {
    box(pig, pig.dangerous ? '#E0504A' : '#F2B45A');
    ctx.font = '8px Silkscreen, monospace';
    text(pig.state.toUpperCase(), Math.round(pig.cx - Camera.x), Math.round(pig.y - Camera.y) - 20, '#F2B45A', 'center');
  }

  // Live values
  const lines = [
    'FPS       ' + Math.round(game.fps),
    'VX        ' + Math.round(p.vx),
    'VY        ' + Math.round(p.vy),
    'ON GROUND ' + p.onGround,
    'COYOTE    ' + Math.max(0, p.coyoteTimer).toFixed(2),
    'BUFFER    ' + Math.max(0, p.jumpBufferTimer).toFixed(2),
    'PIGEONS   ' + game.pigeons.length,
  ];
  ctx.fillStyle = 'rgba(14,17,24,0.8)';
  ctx.fillRect(8, 46, 120, lines.length * 11 + 6);
  ctx.font = '8px Silkscreen, monospace';
  lines.forEach((l, i) => text(l, 12, 50 + i * 11, '#7FD6A0'));
}

// ---------------------------------------------------------------------
// THE GAME LOOP – with a "fixed timestep".
//
// requestAnimationFrame calls frame() before every screen refresh:
// 60× per second on a 60 Hz monitor, 144× on a 144 Hz one.
// If we moved Chloé once per frame, she'd jump differently on every
// monitor. So instead we collect the real time that passed in an
// "accumulator" and run update() in exact 1/60 s steps.
// ---------------------------------------------------------------------
let lastTime = 0;
let accumulator = 0;

function frame(now) {
  let delta = (now - lastTime) / 1000; // ms → seconds
  lastTime = now;

  // If the tab was in the background, don't try to catch up minutes.
  if (delta > 0.25) delta = 0.25;
  game.fps += (1 / Math.max(delta, 0.001) - game.fps) * 0.05; // smoothed

  accumulator += delta;
  while (accumulator >= CONFIG.fixedStep) {
    update(CONFIG.fixedStep);
    Input.endStep(); // "just pressed" only lasts one step
    accumulator -= CONFIG.fixedStep;
  }

  render();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------
// BOOT – wait for the images AND the pixel font (font max 1.5 s), then start.
// ---------------------------------------------------------------------
function boot() {
  resize();
  window.addEventListener('resize', resize);
  Input.init();
  Background.init();
  startLevel();
  requestAnimationFrame((t) => {
    lastTime = t;
    requestAnimationFrame(frame);
  });
}

const fontTimeout = new Promise((resolve) => setTimeout(resolve, 1500));
const fontReady = Promise.race([document.fonts.load('8px Silkscreen'), fontTimeout]).catch(() => {});
Promise.all([fontReady, Assets.load()]).then(boot);

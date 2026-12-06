// =====================================================================
// CONFIG – every number that changes how the game LOOKS and FEELS.
//
// Workflow: change a value → save → reload the browser (F5).
// Units: pixels (px) and seconds (s).
// "px/s"  = speed      (how many pixels per second)
// "px/s²" = acceleration (how much the speed changes per second)
// =====================================================================

const CONFIG = {
  // Internal resolution. Everything is drawn at 640×360,
  // then the canvas gets scaled up by a whole number so pixels stay crisp.
  width: 640,
  height: 360,

  // One tile of the level grid is 16×16 px.
  tileSize: 16,

  // The physics updates exactly 60 times per second, no matter how fast
  // your monitor is (60 Hz, 144 Hz ...). See main.js → "the game loop".
  fixedStep: 1 / 60,

  player: {
    // Size of the HITBOX (the invisible box used for collisions).
    // The sprite is ~44 px tall – the hitbox is smaller on purpose:
    // her hair can poke over a ledge without counting as a hit.
    // Press G in the game to see the hitbox.
    width: 14,
    height: 34,

    // --- Running ---
    maxRunSpeed: 160,    // px/s   top speed
    groundAccel: 1400,   // px/s²  how fast she reaches top speed
    groundFriction: 1800,// px/s²  how fast she stops when you let go
    airAccel: 900,       // px/s²  steering in the air (a bit weaker)
    airFriction: 300,    // px/s²  slowing down in the air (much weaker)

    // --- Jumping & falling ---
    gravity: 1500,       // px/s²  pulls her down every frame
    fallGravityMult: 1.3,// falling is a bit faster than rising → feels less floaty
    maxFallSpeed: 420,   // px/s   terminal velocity
    jumpVelocity: 470,   // px/s   upward speed at the moment you press jump
                         //        → full jump ≈ 73 px ≈ 4.5 tiles high
    jumpCut: 0.45,       // release jump early → upward speed × 0.45 = short hop

    // --- Forgiveness ("game feel" tricks from the research doc) ---
    coyoteTime: 0.09,    // s  you can still jump 90 ms after walking off a ledge
    jumpBuffer: 0.10,    // s  a jump pressed 100 ms BEFORE landing still counts
    dropThroughTime: 0.2,// s  ↓ + jump on a balcony: ignore balconies this long

    // --- Getting hit ---
    maxHearts: 3,
    invincibleTime: 1.2, // s  blinking after a hit, can't be hurt again
    hurtControlLock: 0.25,// s no control while being knocked back
    knockbackX: 150,     // px/s pushed away from the pigeon
    knockbackY: 260,     // px/s pushed up
  },

  // The phone flash: Chloé's only "weapon". It doesn't hurt – it dazzles.
  flash: {
    maxCharge: 4,        // segments in the HUD
    rechargeTime: 2.5,   // s to refill ONE segment
    range: 120,          // px how far the light reaches in front of her
    height: 80,          // px how tall the cone is at its far end
    stunTime: 2.2,       // s a pigeon stays dazed
  },

  pigeon: {
    width: 14,           // hitbox
    height: 14,
    walkSpeed: 28,       // px/s patrol
    sightRange: 130,     // px how close Chloé must be before it attacks
    swoopSpeed: 170,     // px/s diving at her
    returnSpeed: 90,     // px/s flying back home
    cooldown: 2.5,       // s rest between attacks
  },

  score: {
    croissant: 100,
    stun: 50,            // flashing a pigeon
    stomp: 100,          // jumping on a walking pigeon
    vault: 200,          // jumping on a dazed pigeon ("flash & dash")
    goal: 1000,
  },

  camera: {
    lerp: 6,        // how quickly the camera catches up (higher = snappier)
    lookAhead: 48,  // px the camera looks ahead in the running direction
  },

  // Parallax: how fast each background layer scrolls compared to the playfield.
  // 0 = doesn't move (sky), 1 = moves with the level.
  parallax: {
    far: 0.15,
    mid: 0.4,
    // Layers sit on the bottom of the screen. Positive = push the layer down.
    farOffsetY: -95,
    midOffsetY: 0,

    // DEPTH TINT – "atmospheric perspective", the painter's trick:
    // things further away get darker / hazier and lose contrast, so the
    // eye instantly separates them from the playfield.
    // Amount: 0 = original colours, 1 = completely filled with the tint colour.
    farTintColor: '#5A5F86', // far skyline melts into the sky
    farTint: 0.45,
    // Mid rooftops: flattened towards a MEDIUM dusk blue, not towards black.
    // Chloé wears black – a too-dark background would swallow her silhouette.
    midTintColor: '#3B4363',
    midTint: 0.55,
  },

  // The master palette from the mood board.
  colors: {
    night:     '#0E1118',
    iron:      '#23272E',
    zinc:      '#6F8294',
    zincLight: '#9FB0C0',
    zincDark:  '#4E5D6E',
    stone:     '#A39880',
    stoneDark: '#7E7462',
    lamp:      '#F2B45A',
    brass:     '#B9853F',
    dawn:      '#E8A48A',
    brick:     '#B5625A',
    brickDark: '#8A4440',
    white:     '#F2F0EA',
  },
};

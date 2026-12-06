# Lenoir – Prototype

## Run it
Double-click `index.html`. That's it – no server, no install.
(VS Code + the "Live Server" extension also works and reloads automatically when you save.)

## Controls
| Key | Action |
|---|---|
| ← → or A D | run |
| Space / ↑ / W | jump (tap = small hop, hold = full jump) |
| F (or J) | **phone flash** – dazzles pigeons in front of you (4 charges, refill slowly) |
| ↓ + Space | drop down through a balcony |
| G | debug view (hitboxes, flash area, pigeon states, live numbers) |
| R | restart |

## How to play
- **Pigeons** patrol roofs and balconies. Get close and they **swoop** at you → you lose a heart.
- **Flash** them (F) → dazed for 2 s, harmless. Then **jump on the dazed pigeon** to vault off it (+200). That's "flash & dash".
- You can also **stomp** a walking pigeon from above – it gets dazed. Flying pigeons can only be flashed.
- 3 hearts. Falling off the roofs costs a heart, you restart at the last safe spot.
- Collect croissants, reach the flag.

## Files – read them in this order
| File | Job |
|---|---|
| `js/config.js` | **All the numbers.** Speed, gravity, jump, flash, pigeons, score … start here. |
| `js/assets.js` | Loads all images before the game starts. |
| `js/input.js` | Which keys are held / just pressed. |
| `js/level.js` | The level as a text drawing + how tiles are drawn. |
| `js/background.js` | Parallax layers + the depth tint. |
| `js/camera.js` | Follows Chloé smoothly, never leaves the level. |
| `js/physics.js` | **Shared** tile collisions (Chloé + pigeons use the same code), `overlaps()`, `approach()`. |
| `js/sprites.js` | Which frames make which animation + the `Animator`. |
| `js/player.js` | Chloé: running, jumping, getting hit, bouncing, which animation to show. |
| `js/enemies.js` | The pigeon – a **state machine** (walk → swoop → return, stunned, flee). |
| `js/main.js` | The game loop, flash, hearts, pigeon collisions, HUD, debug view. |
| `assets/` | `chloe_strip.png` (14 frames, 48×48), `pigeon_strip.png` (3 frames, 32×32), `layer_far.png`, `layer_mid.png`. **Placeholders** made from the AI concept art. |

## Try this (one at a time, reload after each)
1. `config.js` → `gravity: 900` → floaty moon jump. Then `2400` → heavy.
2. `coyoteTime: 0` and `jumpBuffer: 0` → feel how much harder it gets. Put them back.
3. `jumpCut: 1` → tapping jump now always gives a full jump.
4. `camera.lerp: 2` vs `20` → lazy vs. glued-on camera.
5. `parallax.far: 0.5` → the skyline suddenly feels close.
6. `level.js` → draw a new balcony with `=====` somewhere in the map. Put a pigeon `b` on it.
7. `player.js` → find `this.scaleY = 1.15` (jump stretch) and set it to `2`. Silly – but you'll see what "juice" does.
8. `sprites.js` → run `fps: 14` → try `6` and `24`. Watch her feet.
9. `config.js` → `parallax.midTint: 0` vs `0.8`, and `midTintColor: '#141A2A'` (dark). See how Chloé disappears against a dark background.
10. `config.js` → `pigeon.sightRange: 250` and `swoopSpeed: 300` → angry Paris.
11. `config.js` → `flash.rechargeTime: 0.3` → infinite flash. Too easy? That's why it has a battery.
12. Press **G** and watch the pigeon labels change: WALK → SWOOP → RETURN. That's the state machine live.

## Status
- ✅ Step 1: grey box movement
- ✅ Step 2: specs – tiles 16 px, Chloé sprite in a 48×48 frame (~44 px tall), hitbox 14×34
- ✅ Step 3: placeholder sprite + painted parallax + depth tint
- ✅ Step 4: pigeons, phone flash, hearts, stomp/vault, checkpoints, game over
- ⬜ Git + GitHub Pages
- ⬜ Aseprite – zinc-roof tileset, then a clean run cycle
- ⬜ Juice & sound – rain, landing dust, ZzFX
- ⬜ LDtk level editor, level 1-2

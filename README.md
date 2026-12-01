# COMET COURIER

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Erwinsays12/makefun-best-arcade-game/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Erwinsays12/makefun-best-arcade-game/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

A gravity arcade game: you are a comet. Steer with thrust, slingshot around planets, grab star shards, and don't hit anything. Entry for the make.fun competition [best-arcade-game-20261201-2000](https://make.fun/c/best-arcade-game-20261201-2000).

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). No build step, no network, no assets — everything is procedural canvas drawing and WebAudio synthesis.

| Control | What it does |
|---|---|
| Arrows / WASD | Thrust |
| Mouse (hold) | Thrust toward the cursor |
| Enter / Space / click | Start, or fly again after game over |
| R | Instant restart |
| P / Esc | Pause |
| M | Mute |

## The game

- **One rule:** fly the comet, grab every star shard to clear the wave. Planets pull you in with real gravity — use them, don't touch them.
- **Risk pays:** a close pass by a planet scores GRAZE +25 and fires a slingshot boost. Chain shards within 2.5 seconds to multiply their value up to x8.
- **Escalation:** each wave adds planets, faster asteroids and more shards. Three lives; a crash tells you exactly what killed you ("CRASHED INTO A PLANET" / "SHATTERED BY AN ASTEROID"), respawn comes with a 2-second shield.
- **Feel:** instant restart, same-frame thrust, screen shake and an explosion on every death, a wave-clear fanfare, and a synth soundtrack that starts on your first move.
- **HUD:** wave top-left, score top-centre, lives top-right — and the game-over screen shows the final score and your best.

## Build notes

- `game/src/config.js` — all tuning numbers (field, thrust, gravity, wave scaling, palette).
- `game/src/random.js` — seeded RNG (mulberry32), so a fixed seed builds the same wave.
- `game/src/physics.js` — comet thrust/gravity/wrap and circle collision tests.
- `game/src/world.js` — game state and rules: waves, shards, grazes, crashes, scoring.
- `game/src/autopilot.js` — screenshot autopilot: tries nine thrust directions, keeps the safe ones, chases the nearest shard.
- `game/src/shots.js` — the `?shot=title|play|graze|over` scenes, played forward from a fresh world.
- `game/src/render.js` — Renderer: starfield, nebulae, planets, shards, comet, HUD, screens.
- `game/src/audio.js` — SoundBank: synthesised SFX + bass loop, no audio files.
- `game/src/input.js` — keyboard held-set + edge presses, mouse steering.
- `game/src/main.js` — game loop, title/play/pause/game-over screens, shot staging.
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` via `vendor/makefun-game.ts`.

Run it locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`, then serve `out/game` and open it. Screenshots are real renders of the game taken in headless Chromium (`?shot=title|play|graze|over&seed=7`).

## License

MIT — see [LICENSE](LICENSE).

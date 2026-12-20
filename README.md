[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/InfoScout-X/skyline-ring-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/InfoScout-X/skyline-ring-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

<sub>Entered on [make.fun](https://make.fun/bounty/best-flight-game-20261219-1200?ref=wfq0z07m&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>

# Skyline Ring Runner

A complete courier flight game in plain canvas JavaScript: chase and cockpit
views over a procedural river valley, sunset coast and mountain wall, with
lit instruments, a compass/altitude/speed HUD, glowing target rings, fuel and
hull management, three missions, and a gentle touchdown on Runway 36 to win.

- Competition: Make the best flight game
- Slug: `best-flight-game-20261219-1200`
- Prize: $100 shared by the top 50
- Deadline: 2026-12-20 20:00 (Beijing time, UTC+8)
- Bounty: https://make.fun/bounty/best-flight-game-20261219-1200

## Play

Open `game/index.html` in desktop Chrome (no network, no build step), or:

```sh
node serve.ts        # then open http://localhost:8080
```

- **Enter** take off · **1/2/3** choose mission (Valley Courier, Coastline
  Dash, Dusk Landing)
- **← → / A D** bank and turn · **↑ ↓ / W S** pitch · **R / F** throttle
- **Mouse drag** steers · **C** cockpit/chase camera · **P** pause · **M** sound

Bank to turn, trade speed for height, mind the stall, the fuel gauge and the
hull. Thread every ring — centred passes score more, near misses cost hull —
then line up on Runway 36 and land slow, flat and wings-level. Fuel, hull and
time bonuses reward a disciplined sortie.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Layout

- `game/src/config.js` — missions, runway, tuning
- `game/src/world.js` — procedural terrain, river/coast, ring course, town
- `game/src/flight.js` — flight model, rings, landing/crash, self-test
- `game/src/render.js` — pseudo-3D canvas renderer, aircraft, cockpit
- `game/src/hud.js` — compass, tapes, lit gauges, chart, overlays
- `game/src/input.js`, `game/src/audio.js` — controls, procedural WebAudio
- `game/src/main.js` — game loop and screenshot presets (`?shot=1..4`)

Original code, art and sound; no external assets or libraries.

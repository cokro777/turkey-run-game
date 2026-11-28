[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/cokro777/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/cokro777/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Turkey Trot — Barnyard Breakout

An original turkey escape game for the make.fun bounty **"Make the best turkey escape game"**
(`turkey-run-game-01`). Thanksgiving is coming — and you are NOT on the menu.

## The game

You are a turkey who has just slipped out of the barn. The farmer is right behind you,
carving knife in hand. Sprint **1,000 m** across the farm to the pine forest:

- **Jump** (Space / ↑ / W, or click) over the red-hot **ovens** and hay bales
- **Duck** (↓ / S) under the flying **carving knives**
- **Grab corn** for +25 points and thread hazards for "Close!" near-miss bonuses
- Watch the **Farmer Distance** meter: every hit and every hay-bale trip lets him close
  the gap — if it empties, he grabs you by the tail feathers

Title screen, in-run HUD (score, distance, lives, corn, farmer meter, forest progress
bar), and an end screen for **caught** or **escaped**, with restart (R). Sound is
synthesised live with the Web Audio API (gobbles, chimes, thuds) — no audio files.

## Tech

Plain static files, zero libraries, zero network requests: `game/index.html` loads one
ES module (`game/src/game.js`) that draws everything on a canvas in code. It plays
offline in desktop Chrome from any static server.

## Run it locally

```sh
node serve.ts          # serves game/ on http://localhost:8080
# or: python3 -m http.server -d game 8080
```

## Hand-in program

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts`
(copied from the competition kit unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of this game's own code in headless
Chrome (title, chase gameplay, mid-leap action, escaped end screen), staged with the
game's deterministic `?shot=` states and a fixed seed.

Licensed under the MIT License (see `LICENSE`).

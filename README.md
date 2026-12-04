[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ruofanliu2027-cyber/makefun-space-game/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ruofanliu2027-cyber/makefun-space-game/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# Starward Survey

Pilot the survey ship **Wayfinder** across the Vey Reach — a 2D space exploration game built
for the make.fun "best space exploration game" bounty. Scan all eight sites, collect their
finds, and bring the survey home before the mission clock runs out.

## How to play

- **WASD / arrow keys** — thrust (with real drift: the ship keeps its velocity)
- **Space** — brake
- **E** — scan the nearest site in range (costs a little fuel; the scan answers after a sweep)
- **Click a site** — set a course; a gold line shows the route and distance
- **Esc** — clear the course
- **M** — mute

Fly close to a scanned site and slow down to dock and collect its resource. Fuel is life:
thrust burns it, scans cost it, and only Hearthgate Station and the two fuel caches refill
it. Cinderfall's heat eats your hull, and the Vey-9 asteroid field punishes fast flying.

## The survey

| Site | Kind | Find |
| --- | --- | --- |
| Thren | rocky world | Iron Ore |
| Kestrel's Veil | gas giant | Helium-3 |
| Iomara | ice moon | Water Ice |
| Vey-9 Field | asteroid field | Xenocrystal |
| Solace | green world | Biosignatures |
| Cinderfall | volcanic world | Rare Metals |
| Nadir Deep | dark world | Ancient Relic |
| The Pale Beacon | derelict station | Lost Archive |

The HUD shows fuel and hull gauges, credits, the mission clock, a star-chart minimap, and
the ship's log of everything found. The further a site sits from Hearthgate, the richer its
find — the map rewards going further.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files. `main.ts` hands the
game in (`MAKEFUN_OUTPUT_DIR=out node main.ts`).

## Layout

- `game/src/config.js` — tuning numbers, sites, palette
- `game/src/random.js` — seeded generator for the starfield
- `game/src/world.js` — flight physics, scanning, docking, hazards, log
- `game/src/render.js` — canvas drawing, HUD, minimap, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised Web Audio sound effects
- `game/src/shots.js` — deterministic screenshot scenes (autopilot plays the real rules)
- `game/src/main.js` — the game loop

All names, art, and sounds are original. MIT licensed.

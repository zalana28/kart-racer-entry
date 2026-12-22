# Ember Bay Kart Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=kart-racer-entry)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/zalana28/kart-racer-entry/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=kart-racer-entry-rank)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/zalana28/kart-racer-entry/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=kart-racer-entry-reward)

An original top-down kart racer built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Eight racers, three laps of the Ember Bay circuit, one checkered line.
You start fifth on the grid. Drift the bends to charge a mini-boost,
grab the golden crates for items, and cross the finish first.

## How to play

Serve the `game/` folder with any static file server and open it in a
desktop browser — no build step, no network requests, no assets to load
(everything is drawn from code):

```sh
npx serve game        # or: python3 -m http.server -d game
```

| Input | Action |
|---|---|
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `SHIFT` + steer | Drift — release for a mini-boost |
| `SPACE` / `E` / click item slot | Use item |
| Hold mouse left / right | Steer |
| `P` | Pause |
| `R` | Restart the race |

## Items

Crates respawn a few seconds after pickup, and racers further back draw
the stronger comebacks:

- **Turbo Pepper** — a fiery burst of speed
- **Bubble Shield** — forgives one oil slick
- **Oil Slick** — drop it behind you; whoever touches it spins
- **Comet Star** — blazing speed with a shield, mostly for the back of the field

Chevron boost pads on the straights reward the brave line, and the grass
is slow — cut corners at your peril.

## Layout

- `game/index.html` — the page; loads the ES modules in `game/src/`
  (`track.js` circuit spline, `karts.js` racers, `items.js` pickups,
  `render.js` world, `hud.js` interface, `audio.js` synthesized sound,
  `main.js` race logic, physics and rival AI)
- `screenshots/` — real renders of the game (`?shot=grid|race|items|finish`
  stages each pose in the game's own code)
- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with the vendored
  make.fun library in `vendor/makefun-game.ts`

Run the entry program locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.

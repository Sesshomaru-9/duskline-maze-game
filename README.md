# Duskline Maze — Lantern Cat Escape

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Sesshomaru-9/duskline-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Sesshomaru-9/duskline-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete, original maze game that plays offline in a desktop browser
from static files. Guide the lantern cat through foggy procedural mazes:
find the brass key, dodge patrolling shadow wisps and thorn traps,
collect ember gems, and escape through the glowing EXIT door. Every run
is timed and counted (time, moves, gems, hearts, explored map, score),
and the minimap fills in as you explore.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.
No network requests, no build step, no dependencies.

## Controls

- **WASD / arrow keys** — walk the maze
- **Click any tile** — the cat pathfinds there (mouse play)
- **H** — golden hint trail to the key / exit (−120 points)
- **P** — pause · **R** — restart · **M** — mute · **Enter** — start / next

## The game

- 3 chapters (Ember Garden, Moonlit Vaults, The Duskline Deep) with
  growing seeded procedural mazes — recursive-backtracker carving plus
  knocked-through loops, contents placed by BFS distance.
- Fog of war with a lantern radius; the side minimap fills as you go and
  tracks you, the key, gems and the exit.
- Locked EXIT door beaconed from the start; brass key placed off the
  direct route; ember gems, thorn traps, and shadow wisps that chase
  when you come close. Three hearts; a wisp hit knocks you back to START.
- Run summary with stars, par time, moves, gems, hearts, explored % and
  final score. Synthesized WebAudio sound (no audio files).

## Layout

- `game/index.html` + `game/src/*.js` — the game (config, random, maze,
  audio, render, main)
- `main.ts` — Node 22 hand-in program: copies `game/` and
  `screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes
  `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game (`?shot=play|menu|key|win`)
- `shots.json` — the screenshot scenes used

## License

MIT (see `LICENSE`).

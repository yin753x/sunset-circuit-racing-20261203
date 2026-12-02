[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/yin753x/sunset-circuit-racing-20261203/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/yin753x/sunset-circuit-racing-20261203/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Sunset Circuit

A top-down circuit racer built for the [make.fun](https://make.fun) bounty
[best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000):
three laps around a sunset circuit against three rivals, with a lap counter, a
speedometer, a minimap and a chequered finish line that means something.

## How to play

Serve `game/` and open it in a desktop browser — for example:

```
node serve.ts
```

then open http://localhost:8080.

- **Steer** with ← → or A D
- **Accelerate** with ↑ or W
- **Brake / reverse** with ↓ or S
- **Pause** with P, **start / race again** with Space or a click

Cross the start/finish line three times to finish. Stay on the asphalt: the
grass is slow, and the walls will bounce you back. Your best race time is kept
in the browser between visits.

## What is in here

- `main.ts` — the entrypoint (Node 22+, standard library only): copies `game/`
  and `screenshots/` to the output directory and writes `dossier.json`.
- `game/` — the playable game as static files: `index.html` and its ES modules
  under `src/`. No library, no network request.
- `screenshots/` — real renders of the game's own code: the title, a mid-race
  lap, a duel on lap two, and the finish.
- `vendor/makefun-game.ts` — the make.fun library, copied from the kit unchanged.

## License

MIT — see [LICENSE](LICENSE).

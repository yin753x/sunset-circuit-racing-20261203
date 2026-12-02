// The race: the grid, the countdown, the clock, positions and the finish. The world owns
// the four cars and steps them; it knows nothing about drawing or keys. A race is 3 laps;
// the first car over the line after the third lap wins, and the player's result is their
// total time, best lap and finishing position.

import { CAR_COUNT, LAPS, RIVALS, PLAYER_COLOR, PLAYER_NAME, STEP, CAR } from './config.js';
import { createCar, separateCars } from './car.js';

export const RACE_TITLE = 'title';
export const RACE_COUNTDOWN = 'countdown';
export const RACE_PLAY = 'play';
export const RACE_OVER = 'over';

const COUNTDOWN_MS = 3200;
const GRID_BACK = [40, 85, 130, 175];
const GRID_LANE = [-26, 26, -26, 26];

export function createWorld(track, random) {
  const cars = [];
  const player = createCar(track, { color: PLAYER_COLOR, name: PLAYER_NAME, isPlayer: true, topSpeed: CAR.topSpeed, lookAhead: 150 });
  cars.push(player.car);
  const drivers = [player];
  for (let i = 0; i < RIVALS.length; i += 1) {
    const spec = RIVALS[i];
    const driver = createCar(track, {
      color: spec.color,
      name: spec.name,
      isPlayer: false,
      topSpeed: CAR.topSpeed * spec.topShare,
      lookAhead: spec.lookAhead,
    });
    drivers.push(driver);
    cars.push(driver.car);
  }

  const state = {
    phase: RACE_TITLE,
    countdownMs: COUNTDOWN_MS,
    raceMs: 0,
    player,
    drivers,
    cars,
    /** The player's finishing position, once the race is over. */
    finishPosition: 0,
    /** Best lap of the player, in ms, or 0 when none is banked yet. */
    bestLapMs: 0,
    /** True while the player is heading the wrong way around the track. */
    wrongWay: false,
    /** True on the player's last lap. */
    finalLap: false,
    /** Seconds the "FINISH" banner has been up. */
    finishBannerMs: 0,
  };

  function reset() {
    for (let i = 0; i < drivers.length; i += 1) drivers[i].placeOnGrid(GRID_BACK[i], GRID_LANE[i]);
    state.phase = RACE_TITLE;
    state.countdownMs = COUNTDOWN_MS;
    state.raceMs = 0;
    state.finishPosition = 0;
    state.bestLapMs = 0;
    state.wrongWay = false;
    state.finalLap = false;
    state.finishBannerMs = 0;
  }

  function startRace() {
    reset();
    state.phase = RACE_COUNTDOWN;
  }

  /** Positions, best first, by total progress along the track. */
  function positions() {
    return [...cars].sort((a, b) => b.progress - a.progress);
  }

  function playerPosition() {
    return positions().indexOf(player.car) + 1;
  }

  function step(dt, steer, throttle, brake) {
    if (state.phase === RACE_COUNTDOWN) {
      state.countdownMs -= dt * 1000;
      if (state.countdownMs <= 0) {
        state.phase = RACE_PLAY;
        state.raceMs = 0;
        for (const d of drivers) d.car.lapStartMs = 0;
      }
      return;
    }
    if (state.phase !== RACE_PLAY) return;
    state.raceMs += dt * 1000;

    // The player, from the keys; the rivals, from their own autopilots.
    player.step(dt, steer, throttle, brake, state.raceMs);
    for (let i = 1; i < drivers.length; i += 1) {
      const d = drivers[i];
      if (d.car.finished) continue;
      const drive = d.autoDrive();
      d.step(dt, drive.steer, drive.throttle, drive.brake, state.raceMs);
    }
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) separateCars(cars[i], cars[j]);
    }

    const p = player.car;
    state.wrongWay = p.wrongTime > 1.2 && !p.finished;
    state.finalLap = p.lap === LAPS - 1 && !p.finished;
    if (p.lapTimes.length > 0) {
      state.bestLapMs = Math.min(...p.lapTimes);
    }

    // Finish: the player crosses the line after lap 3, or any rival does first.
    for (const d of drivers) {
      const c = d.car;
      if (!c.finished && c.progress >= LAPS * track.length) {
        c.finished = true;
        c.finishMs = state.raceMs;
      }
    }
    if (p.finished) {
      state.phase = RACE_OVER;
      state.finishPosition = positions().indexOf(p) + 1;
      state.finishBannerMs = 0;
    }
  }

  /** Title-screen backdrop: the cars creep around the track on autopilot. */
  function stepBackdrop(dt) {
    for (const d of drivers) {
      const drive = d.autoDrive();
      d.step(dt, drive.steer, drive.throttle * 0.55, drive.brake, 0);
    }
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) separateCars(cars[i], cars[j]);
    }
  }

  reset();
  return { state, reset, startRace, step, stepBackdrop, positions, playerPosition, track };
}

// The screenshot scenes behind ?shot=start|race|duel|finish. Each one plays the real rules
// forward from a fresh grid, steered by the same autopilot the rivals use, so every frame is
// what a short race really looks like and the same seed always gives the same frame.

import { LAPS, STEP } from './config.js';
import { RACE_COUNTDOWN, RACE_OVER, RACE_PLAY } from './world.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const RACE_SECONDS = 11;
const DUEL_SECONDS = 15;
const FINISH_LIMIT_SECONDS = 180;
const SAMPLE = STEP;

/** Drive the player's car with the rivals' autopilot, through the world step. */
function drivePlayer(world, dt) {
  const drive = world.state.player.autoDrive();
  world.step(dt, drive.steer, drive.throttle, drive.brake);
}

/** Skip the countdown instantly: the race clock starts at the green light. */
function skipCountdown(world) {
  while (world.state.phase === RACE_COUNTDOWN) world.step(SAMPLE, 0, 0, 0);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best race
 * time to show. Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'race' && name !== 'duel' && name !== 'finish') {
    // Title: the cars cruise the circuit behind the panel.
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.stepBackdrop(SAMPLE);
    return { screen: SCREEN_TITLE, bestMs: 95230 };
  }
  world.startRace();
  skipCountdown(world);
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : name === 'duel' ? DUEL_SECONDS : RACE_SECONDS;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    if (world.state.phase === RACE_OVER) break;
    drivePlayer(world, SAMPLE);
  }
  const over = world.state.phase === RACE_OVER;
  if (name === 'finish' && !over) {
    // The autopilot should always finish inside the limit; if it did not, show the race
    // as it stands rather than a blank result.
    return { screen: SCREEN_PLAY, bestMs: 0 };
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, bestMs: over ? world.state.player.car.finishMs : 0 };
}

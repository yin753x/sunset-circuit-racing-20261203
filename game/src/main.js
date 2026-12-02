// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The race moves between four screens: title, countdown, play, paused and over.
//
// ?seed=N fixes the scenery and rival variation. ?shot=start|race|duel|finish (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createWorld, RACE_COUNTDOWN, RACE_OVER, RACE_PLAY, RACE_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack(createRandom(seed));
const world = createWorld(track, createRandom(seed + 7919));
const renderer = createRenderer(canvas, track);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.bestMs, world.playerPosition());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    world.startRace();
    screen = SCREEN_COUNTDOWN;
    announce('Race starting. 3, 2, 1, go.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    const total = world.state.player.car.finishMs;
    if (total > 0 && (best === 0 || total < best)) {
      best = total;
      saveBest(best);
    }
    announce(`Finished ${world.state.finishPosition} of ${world.state.cars.length}. Total time ${total} milliseconds. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        world.stepBackdrop(STEP);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        if (screen === SCREEN_COUNTDOWN) world.step(STEP, 0, 0, 0);
        else world.step(STEP, input.steer(), input.throttle(), input.brake());
        accumulator -= STEP;
        // The green light: the countdown screen hands over to the play screen, so
        // the keys start steering the car instead of being ignored.
        if (screen === SCREEN_COUNTDOWN && world.state.phase === RACE_PLAY) screen = SCREEN_PLAY;
        if (world.state.phase === RACE_OVER) endRace();
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.playerPosition());
  }

  // Leaving the tab pauses a running race rather than letting rivals drive off unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Circuit. Press Space or click to start the race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// One race car: position, heading, a velocity vector with grip, and the arcade physics
// every car shares — player and rivals alike. Steering turns the heading; the velocity is
// pulled toward it, so a car slides a little when it turns hard at speed. Off the asphalt
// the car drags hard and its top speed falls; past the outer edge the track wall pushes it
// back in, so a car can never leave the circuit.

import { CAR } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createCar(track, spec) {
  const car = {
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    progress: 0,
    lap: 0,
    finished: false,
    finishMs: 0,
    offTrack: false,
    color: spec.color,
    name: spec.name,
    isPlayer: spec.isPlayer,
    topSpeed: spec.topSpeed,
    lookAhead: spec.lookAhead,
    lapTimes: [],
    lapStartMs: 0,
    wrongTime: 0,
    lastProgress: 0,
  };

  /** Put the car on the grid: `back` pixels behind the line, `lane` pixels across it. */
  function placeOnGrid(back, lane) {
    const p = track.pointAt(-back);
    const nx = Math.cos(p.heading + Math.PI / 2);
    const ny = Math.sin(p.heading + Math.PI / 2);
    car.x = p.x + nx * lane;
    car.y = p.y + ny * lane;
    car.angle = p.heading;
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
    car.progress = -back;
    // The progress tracker compares wrapped arc positions, so seed it with the
    // wrapped position the car actually sits at, not the unwrapped -back.
    car.lastProgress = track.nearest(car.x, car.y).s;
    car.lap = 0;
    car.finished = false;
    car.finishMs = 0;
    car.lapTimes = [];
    car.lapStartMs = 0;
    car.wrongTime = 0;
  }

  /**
   * One fixed step. `steer` is -1..1 (left..right), `throttle` 0..1, `brake` 0..1.
   * Returns the car's signed progress change this step, in pixels.
   */
  function step(dt, steer, throttle, brake, raceMs) {
    const near = track.nearest(car.x, car.y);
    car.offTrack = near.dist > track.halfWidth;
    const top = car.offTrack ? Math.min(car.topSpeed, CAR.grassSpeed) : car.topSpeed;

    // Steering softens with speed, so the car stays controllable on the straight.
    const speedAbs = Math.abs(car.speed);
    const steerScale = CAR.steerRefSpeed / (CAR.steerRefSpeed + speedAbs * 0.55);
    car.angle += steer * CAR.steerRate * steerScale * dt * (car.speed < -1 ? -1 : 1);

    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const forward = car.vx * fx + car.vy * fy;
    if (throttle > 0 && forward < top) {
      car.vx += fx * CAR.accel * throttle * dt;
      car.vy += fy * CAR.accel * throttle * dt;
    }
    if (brake > 0) {
      const decel = CAR.brake * brake * dt;
      if (forward > decel) {
        car.vx -= fx * decel;
        car.vy -= fy * decel;
      } else if (forward > 0) {
        car.vx -= fx * forward;
        car.vy -= fy * forward;
      } else if (forward > -CAR.reverseSpeed) {
        car.vx -= fx * CAR.accel * 0.55 * brake * dt;
        car.vy -= fy * CAR.accel * 0.55 * brake * dt;
      }
    }

    // Grip: pull the velocity toward the heading, then drag.
    const gripK = 1 - Math.exp(-CAR.grip * dt);
    const wantVx = fx * forward;
    const wantVy = fy * forward;
    car.vx += (wantVx - car.vx) * gripK;
    car.vy += (wantVy - car.vy) * gripK;
    const dragK = Math.exp(-(CAR.drag + (car.offTrack ? CAR.grassDrag : 0)) * dt);
    car.vx *= dragK;
    car.vy *= dragK;
    const quad = 1 - Math.min(0.9, CAR.dragQuad * speedAbs * dt);
    car.vx *= quad;
    car.vy *= quad;

    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // The wall: never further than the asphalt edge plus a car's half width.
    const after = track.nearest(car.x, car.y);
    const maxDist = track.halfWidth + CAR.width / 2 + 4;
    if (after.dist > maxDist) {
      const p = track.points[after.index];
      const dx = car.x - p.x;
      const dy = car.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      car.x = p.x + dx / len * maxDist;
      car.y = p.y + dy / len * maxDist;
      // Kill the outward part of the velocity, keep the along-track part.
      const nx = dx / len;
      const ny = dy / len;
      const outward = car.vx * nx + car.vy * ny;
      if (outward > 0) {
        car.vx -= nx * outward * 1.4;
        car.vy -= ny * outward * 1.4;
      }
      car.vx *= 0.94;
      car.vy *= 0.94;
    }

    car.speed = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);

    // Progress along the centreline, unwrapped across the start line.
    const now = track.nearest(car.x, car.y);
    let delta = now.s - car.lastProgress;
    const half = track.length / 2;
    if (delta < -half) delta += track.length;
    else if (delta > half) delta -= track.length;
    // A teleport across the line (a reset) counts as no progress at all.
    if (Math.abs(delta) > track.length / 4) delta = 0;
    car.lastProgress = now.s;
    car.progress += delta;
    if (delta < -0.5) car.wrongTime += dt;
    else car.wrongTime = Math.max(0, car.wrongTime - dt * 2);
    car.lap = Math.floor(car.progress / track.length);

    // Lap timing: each crossing of the line after the first banks a lap time.
    const lapNow = Math.floor(car.progress / track.length);
    if (lapNow > car.lapTimes.length && car.lapTimes.length < 99) {
      car.lapTimes.push(raceMs - car.lapStartMs);
      car.lapStartMs = raceMs;
    }
    return delta;
  }

  /**
   * Drive toward a point `ahead` pixels up the track from the car's progress: the
   * steering and throttle a rival (or the screenshot autopilot) uses.
   */
  function autoDrive() {
    const target = track.pointAt(car.progress + car.lookAhead);
    const want = Math.atan2(target.y - car.y, target.x - car.x);
    const diff = angleDiff(want, car.angle);
    const steer = clamp(diff * 2.4, -1, 1);
    const curve = Math.abs(track.curvatureAhead(car.progress + 60, 170));
    const cornerSpeed = curve > 0.0009 ? 300 : 520;
    const throttle = car.speed < Math.min(car.topSpeed, cornerSpeed) ? 1 : 0;
    const brake = Math.abs(diff) > 0.75 && car.speed > 300 ? 0.7 : 0;
    return { steer, throttle, brake };
  }

  return { car, placeOnGrid, step, autoDrive };
}

/** Push two overlapping cars apart and share their speed, so rivals never sit inside each other. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = 34;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avgVx = (a.vx + b.vx) / 2;
  const avgVy = (a.vy + b.vy) / 2;
  a.vx = avgVx * 0.9 + a.vx * 0.1;
  a.vy = avgVy * 0.9 + a.vy * 0.1;
  b.vx = avgVx * 0.9 + b.vx * 0.1;
  b.vy = avgVy * 0.9 + b.vy * 0.1;
}

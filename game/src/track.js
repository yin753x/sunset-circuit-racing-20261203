// The circuit: a closed loop of control points, smoothed with a Catmull-Rom spline and
// resampled to evenly spaced points, so every car can ask "where am I on the track" and
// "how far along it have I travelled". Nothing here draws; render.js does that.
//
// The loop runs clockwise on screen (the start straight along the bottom, heading right),
// with a kink at the top and a fast right-hander onto the main straight, so the lap has
// two slow corners, one quick kink and one long straight.

import { FIELD, TRACK_HALF_WIDTH, TRACK_SAMPLES } from './config.js';

/** Control points of the loop, in order. The start/finish line sits at point 0. */
const CONTROL = [
  { x: 210, y: 545 },
  { x: 480, y: 585 },
  { x: 790, y: 575 },
  { x: 1050, y: 520 },
  { x: 1145, y: 390 },
  { x: 1105, y: 235 },
  { x: 945, y: 150 },
  { x: 760, y: 165 },
  { x: 620, y: 110 },
  { x: 460, y: 150 },
  { x: 265, y: 175 },
  { x: 150, y: 300 },
  { x: 150, y: 450 },
];

function catmullPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function smoothLoop(control, perSegment) {
  const points = [];
  const n = control.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    for (let j = 0; j < perSegment; j += 1) points.push(catmullPoint(p0, p1, p2, p3, j / perSegment));
  }
  return points;
}

/** Resample a closed polyline to `count` points spaced evenly by arc length. */
function resample(points, count) {
  const n = points.length;
  const segLen = [];
  let total = 0;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    segLen.push(len);
    total += len;
  }
  const step = total / count;
  const out = [];
  let seg = 0;
  let segStart = 0;
  for (let i = 0; i < count; i += 1) {
    const target = i * step;
    while (segStart + segLen[seg] < target) {
      segStart += segLen[seg];
      seg = (seg + 1) % n;
    }
    const a = points[seg];
    const b = points[(seg + 1) % n];
    const f = segLen[seg] === 0 ? 0 : (target - segStart) / segLen[seg];
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, s: target });
  }
  return { points: out, length: total };
}

export function createTrack(random) {
  const dense = smoothLoop(CONTROL, 24);
  const { points, length } = resample(dense, TRACK_SAMPLES);
  const count = points.length;

  // Heading of the centreline at each sample, from its neighbours.
  const headings = points.map((_, i) => {
    const a = points[(i - 1 + count) % count];
    const b = points[(i + 1) % count];
    return Math.atan2(b.y - a.y, b.x - a.x);
  });

  // Scenery: trees and tyre stacks placed by seed, kept clear of the asphalt and the
  // start straight's grandstand, so the same seed always draws the same circuit.
  const trees = [];
  const stacks = [];
  let guard = 0;
  while (trees.length < 46 && guard < 900) {
    guard += 1;
    const x = 30 + random() * (FIELD.width - 60);
    const y = 30 + random() * (FIELD.height - 60);
    if (nearest(x, y).dist < TRACK_HALF_WIDTH + 46) continue;
    if (x > 280 && x < 620 && y > 600) continue; // grandstand ground
    trees.push({ x, y, r: 13 + random() * 11 });
  }
  guard = 0;
  while (stacks.length < 10 && guard < 400) {
    guard += 1;
    const t = random();
    const near = pointAt(t * length);
    const side = random() < 0.5 ? -1 : 1;
    const off = TRACK_HALF_WIDTH + 26 + random() * 30;
    const nx = Math.cos(near.heading + Math.PI / 2) * side * off;
    const ny = Math.sin(near.heading + Math.PI / 2) * side * off;
    const x = near.x + nx;
    const y = near.y + ny;
    if (x < 24 || x > FIELD.width - 24 || y < 24 || y > FIELD.height - 24) continue;
    stacks.push({ x, y });
  }

  /** The closest centreline sample to (x, y): its index, arc position and distance. */
  function nearest(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < count; i += 1) {
      const dx = points[i].x - x;
      const dy = points[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return { index: best, s: points[best].s, dist: Math.sqrt(bestD), heading: headings[best] };
  }

  /** The centreline point at arc position `s` (wraps around the loop). */
  function pointAt(s) {
    const wrapped = ((s % length) + length) % length;
    const i = Math.floor(wrapped / length * count) % count;
    return { x: points[i].x, y: points[i].y, heading: headings[i], index: i, s: points[i].s };
  }

  /** Signed distance from the centreline: negative is to the left of travel. */
  function signedOffset(x, y) {
    const near = nearest(x, y);
    const dx = x - points[near.index].x;
    const dy = y - points[near.index].y;
    const nx = Math.cos(near.heading + Math.PI / 2);
    const ny = Math.sin(near.heading + Math.PI / 2);
    return dx * nx + dy * ny;
  }

  /** Curvature ahead of arc position `s`: the heading change over `ahead` pixels. */
  function curvatureAhead(s, ahead) {
    const a = pointAt(s).heading;
    const b = pointAt(s + ahead).heading;
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d / ahead;
  }

  return {
    points,
    headings,
    length,
    count,
    halfWidth: TRACK_HALF_WIDTH,
    trees,
    stacks,
    nearest,
    pointAt,
    signedOffset,
    curvatureAhead,
  };
}

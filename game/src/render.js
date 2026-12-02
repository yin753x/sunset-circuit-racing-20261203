// Drawing only: the world's state and the current screen in, pixels out. The whole
// 1280x720 circuit is always on screen, so one screenshot shows the track, the cars, the
// lap counter and the speed at once. Flat shapes and canvas text for the HUD and panels.

import { FIELD, FONT, LAPS, PALETTE } from './config.js';
import { RACE_COUNTDOWN, RACE_OVER, RACE_PLAY, RACE_TITLE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** px/s of car speed shown as one km/h on the speedometer. */
const KMH_PER_PX = 0.45;

function formatTime(ms) {
  if (ms <= 0) return '--:--.--';
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function createRenderer(canvas, track) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  // The minimap's transform, fixed once: the track's bounding box into a small corner box.
  const mapBox = { x: 24, y: FIELD.height - 148, w: 232, h: 124 };
  let mapScale = 1;
  let mapOx = 0;
  let mapOy = 0;
  {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of track.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    mapScale = Math.min(mapBox.w / (maxX - minX), mapBox.h / (maxY - minY)) * 0.92;
    mapOx = mapBox.x + (mapBox.w - (maxX - minX) * mapScale) / 2 - minX * mapScale;
    mapOy = mapBox.y + (mapBox.h - (maxY - minY) * mapScale) / 2 - minY * mapScale;
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function tracePoints(points) {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
    context.closePath();
  }

  function drawGrass() {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mowing stripes, faint, so the grass is not one flat slab.
    context.fillStyle = PALETTE.grassDark;
    for (let y = 0; y < FIELD.height; y += 96) context.fillRect(0, y, FIELD.width, 48);
    // Sand runoff outside the two tight corners.
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.ellipse(1145, 390, 46, 30, 0.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(150, 300, 40, 30, -0.3, 0, Math.PI * 2);
    context.fill();
  }

  function drawTrack() {
    const pts = track.points;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    // White edge, then asphalt, then a darker inner ribbon for depth.
    context.strokeStyle = PALETTE.edge;
    context.lineWidth = track.halfWidth * 2 + 14;
    tracePoints(pts);
    context.stroke();
    context.strokeStyle = PALETTE.asphalt;
    context.lineWidth = track.halfWidth * 2;
    tracePoints(pts);
    context.stroke();
    context.strokeStyle = PALETTE.asphaltDark;
    context.lineWidth = track.halfWidth * 2 - 26;
    tracePoints(pts);
    context.stroke();
    // Dashed centre line.
    context.strokeStyle = PALETTE.centreLine;
    context.lineWidth = 4;
    context.setLineDash([26, 30]);
    tracePoints(pts);
    context.stroke();
    context.setLineDash([]);
    drawFinishLine();
  }

  function drawFinishLine() {
    const p = track.pointAt(0);
    const nx = Math.cos(p.heading + Math.PI / 2);
    const ny = Math.sin(p.heading + Math.PI / 2);
    const fx = Math.cos(p.heading);
    const fy = Math.sin(p.heading);
    const cols = 8;
    const rows = 2;
    const cell = track.halfWidth * 2 / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        context.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2e8';
        const cx = p.x - nx * track.halfWidth + nx * (c + 0.5) * cell + fx * (r - 0.5) * cell;
        const cy = p.y - ny * track.halfWidth + ny * (c + 0.5) * cell + fy * (r - 0.5) * cell;
        context.save();
        context.translate(cx, cy);
        context.rotate(p.heading);
        context.fillRect(-cell / 2, -cell / 2, cell + 1, cell + 1);
        context.restore();
      }
    }
    text('START / FINISH', p.x - nx * (track.halfWidth + 30), p.y - ny * (track.halfWidth + 30), 17, PALETTE.text, 'center', '700');
  }

  function drawScenery() {
    // Grandstand along the bottom, behind the start straight (clear of the minimap).
    context.fillStyle = PALETTE.standRoof;
    context.fillRect(292, 648, 300, 14);
    context.fillStyle = PALETTE.stand;
    context.fillRect(300, 622, 284, 26);
    context.fillStyle = '#d8c9a3';
    for (let i = 0; i < 12; i += 1) {
      context.fillRect(310 + i * 23, 630, 10, 10);
    }
    // Tyre stacks.
    for (const s of track.stacks) {
      context.fillStyle = '#151515';
      context.beginPath();
      context.arc(s.x, s.y, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8e6df';
      context.beginPath();
      context.arc(s.x, s.y, 5, 0, Math.PI * 2);
      context.fill();
    }
    // Trees.
    for (const t of track.trees) {
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.treeLight;
      context.beginPath();
      context.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCar(car) {
    context.save();
    context.translate(car.x, car.y);
    // Soft shadow.
    context.fillStyle = 'rgba(0, 0, 0, 0.30)';
    context.beginPath();
    context.ellipse(3, 5, 22, 13, car.angle, 0, Math.PI * 2);
    context.fill();
    context.rotate(car.angle);
    // Wheels.
    context.fillStyle = '#101010';
    context.fillRect(-14, -13, 10, 5);
    context.fillRect(6, -13, 10, 5);
    context.fillRect(-14, 8, 10, 5);
    context.fillRect(6, 8, 10, 5);
    // Body: nose, cockpit, rear wing.
    context.fillStyle = car.color;
    context.beginPath();
    context.moveTo(19, 0);
    context.lineTo(10, -8);
    context.lineTo(-15, -9);
    context.lineTo(-18, -6);
    context.lineTo(-18, 6);
    context.lineTo(-15, 9);
    context.lineTo(10, 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#20242c';
    context.beginPath();
    context.ellipse(-1, 0, 7, 5.5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = car.color;
    context.fillRect(-20, -10, 4, 20);
    // Nose stripe and headlights.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.fillRect(8, -2, 9, 4);
    context.fillStyle = '#fff7c0';
    context.fillRect(17, -6, 2, 3);
    context.fillRect(17, 3, 2, 3);
    context.restore();
    // The player's tag, so the eye finds its car at once.
    if (car.isPlayer) {
      context.save();
      context.translate(car.x, car.y);
      context.strokeStyle = 'rgba(255,255,255,0.9)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(0, 0, 27, 0, Math.PI * 2);
      context.stroke();
      context.restore();
      text('YOU', car.x, car.y - 32, 16, '#ffffff', 'center', '800');
    }
  }

  function drawHud(state, screen, position) {
    const p = state.player.car;
    const lap = Math.min(p.lap + 1, LAPS);
    context.textBaseline = 'alphabetic';
    // Lap, top left, big.
    text(`LAP ${lap}/${LAPS}`, 28, 66, 52, PALETTE.text, 'left', '800');
    text(`TIME  ${formatTime(state.raceMs)}`, 30, 100, 22, PALETTE.muted, 'left', '600');
    text(`BEST LAP  ${formatTime(state.bestLapMs)}`, 30, 128, 22, PALETTE.muted, 'left', '600');
    // Position, top centre.
    if (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN) {
      text(`${ordinal(position)}  /  ${state.cars.length}`, FIELD.width / 2, 66, 52, PALETTE.gold, 'center', '800');
      if (state.finalLap) text('FINAL LAP', FIELD.width / 2, 100, 24, PALETTE.gold, 'center', '800');
      if (state.wrongWay) text('WRONG WAY!', FIELD.width / 2, 132, 26, PALETTE.danger, 'center', '800');
    }
    // Speed, top right, big.
    const kmh = Math.max(0, Math.round(Math.abs(p.speed) * KMH_PER_PX));
    text(String(kmh), FIELD.width - 28, 66, 52, PALETTE.text, 'right', '800');
    text('km/h', FIELD.width - 30, 100, 22, PALETTE.muted, 'right', '600');
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.fillRect(FIELD.width - 228, 112, 200, 10);
    context.fillStyle = PALETTE.speedBar;
    context.fillRect(FIELD.width - 228, 112, Math.min(200, 200 * Math.abs(p.speed) / 545), 10);
    if (p.offTrack) text('OFF TRACK', FIELD.width - 28, 140, 20, PALETTE.danger, 'right', '800');
    drawMinimap(state);
  }

  function drawMinimap(state) {
    context.fillStyle = 'rgba(20, 24, 34, 0.78)';
    context.fillRect(mapBox.x - 8, mapBox.y - 8, mapBox.w + 16, mapBox.h + 16);
    context.strokeStyle = 'rgba(232, 230, 223, 0.85)';
    context.lineWidth = 3;
    context.lineJoin = 'round';
    context.beginPath();
    for (let i = 0; i < track.points.length; i += 1) {
      const x = mapOx + track.points[i].x * mapScale;
      const y = mapOy + track.points[i].y * mapScale;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.stroke();
    for (const car of state.cars) {
      context.fillStyle = car.color;
      context.beginPath();
      context.arc(mapOx + car.x * mapScale, mapOy + car.y * mapScale, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineH = 34;
    const height = 150 + lines.length * lineH + 78;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, accent || PALETTE.text, 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 138 + i * lineH, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 24, PALETTE.gold, 'center', '700');
  }

  /** Paint one frame: the circuit, the cars, then the HUD or a panel for the screen. */
  function draw(state, screen, bestMs, position) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGrass();
    drawTrack();
    drawScenery();
    for (const car of state.cars) drawCar(car);
    if (screen === SCREEN_TITLE) {
      const lines = [
        '3 laps around Sunset Circuit. Beat the three rivals to the line.',
        'Steer with ← → or A D.  Accelerate with ↑ or W.  Brake with ↓ or S.',
        `Best race time  ${formatTime(bestMs)}`,
        '',
      ];
      drawPanel('SUNSET CIRCUIT', lines, 'Press Space or click to start the race');
      return;
    }
    drawHud(state, screen, position);
    if (screen === SCREEN_COUNTDOWN) {
      // 3.2 s of countdown: 3, 2, 1 for 0.8 s each, then GO! for 0.8 s.
      const left = state.countdownMs;
      const label = left > 2400 ? '3' : left > 1600 ? '2' : left > 800 ? '1' : 'GO!';
      text(label, FIELD.width / 2, FIELD.height / 2 + 40, 120, label === 'GO!' ? PALETTE.gold : PALETTE.text, 'center', '800');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The race will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const p = state.player.car;
      const lines = [
        `You finished ${ordinal(state.finishPosition)} of ${state.cars.length}`,
        `Total time  ${formatTime(p.finishMs)}`,
        `Best lap  ${formatTime(state.bestLapMs)}`,
        `Best race time  ${formatTime(bestMs)}`,
      ];
      drawPanel('FINISH!', lines, 'Press Space or click to race again', PALETTE.gold);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// Sunset Circuit: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. A top-down circuit racer: 3 laps, 4 cars, checkpoints are the track
// itself (progress along the centreline), so cutting a corner never counts as a lap.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** Cars on the grid: the player plus three rivals. */
export const CAR_COUNT = 4;

/** Half the drivable width of the asphalt, in pixels. */
export const TRACK_HALF_WIDTH = 72;

/** How many evenly spaced samples the centreline is resampled to. */
export const TRACK_SAMPLES = 600;

export const CAR = {
  length: 36,
  width: 19,
  /** px/s^2 of forward acceleration at full throttle. */
  accel: 640,
  /** px/s^2 of braking. */
  brake: 980,
  /** Top speed on asphalt, px/s. */
  topSpeed: 545,
  /** Top speed in reverse, px/s. */
  reverseSpeed: 170,
  /** Top speed while off the asphalt, px/s. */
  grassSpeed: 210,
  /** Steering rate at full lock, radians per second, at reference speed. */
  steerRate: 3.1,
  /** Speed (px/s) the steering rate is tuned at; steering softens above it. */
  steerRefSpeed: 320,
  /** How fast the velocity vector is pulled toward the heading (grip), per second. */
  grip: 7.5,
  /** Rolling drag, per second, and quadratic drag, per px. */
  drag: 0.35,
  dragQuad: 0.00045,
  /** Extra drag while on grass, per second. */
  grassDrag: 2.4,
};

/** Rival pace: each rival's top speed as a share of the player's, and its look-ahead. */
export const RIVALS = [
  { color: '#3b82f6', topShare: 0.965, lookAhead: 150, name: 'BLUE' },
  { color: '#22c55e', topShare: 0.945, lookAhead: 135, name: 'GREEN' },
  { color: '#a855f7', topShare: 0.925, lookAhead: 120, name: 'VIOLET' },
];

export const PLAYER_COLOR = '#f97316';
export const PLAYER_NAME = 'YOU';

export const PALETTE = {
  backdrop: '#1c2433',
  grass: '#2c6b3c',
  grassDark: '#255c33',
  sand: '#b99a5b',
  asphalt: '#3a3d44',
  asphaltDark: '#33363d',
  edge: '#e8e6df',
  centreLine: 'rgba(232, 230, 223, 0.55)',
  curbRed: '#d43d2f',
  curbWhite: '#f2efe6',
  tree: '#1e4d2a',
  treeLight: '#2a6b3a',
  stand: '#8a6d4b',
  standRoof: '#5d4a33',
  text: '#f4f1e8',
  muted: '#b9b3a4',
  gold: '#f2c94c',
  panel: 'rgba(20, 24, 34, 0.92)',
  panelEdge: '#4a4f5c',
  danger: '#ff5a4e',
  speedBar: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-circuit.best-ms';

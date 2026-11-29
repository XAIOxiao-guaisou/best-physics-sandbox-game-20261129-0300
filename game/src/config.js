// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600, toolbarY: 636 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = { normal: 1500, low: 550, zero: 0 };
export const WIND = { off: 0, breeze: 90, gale: 260 };

export const PARTS_BUDGET = 60;
export const CARGO_GOAL = 3;

/** The chasm the bridge must cross, and the flag the cargo must reach. */
export const GAP = { left: 420, right: 860 };
export const FLAG_X = 1150;
export const CARGO_SPAWN = { x: 96, y: 540 };
export const HEIGHT_LINE_Y = 210;

/** Beam costs in parts, and how much stretch a stick takes before it snaps. */
export const COST = { beam: 1, plank: 2, rope: 1, ball: 2, wheel: 3, cargo: 0 };
export const BREAK_STRAIN = { beam: 0.30, plank: 0.55, rope: 0.80 };

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyBottom: '#dff3fd',
  sun: '#ffd94d',
  cloud: '#ffffff',
  hillFar: '#a8d3a0',
  hillNear: '#7cb87a',
  grass: '#58a34c',
  dirt: '#8a5a33',
  dirtDark: '#6e4525',
  water: '#3d9bd6',
  waterDeep: '#2273ab',
  wood: '#b07a3f',
  woodDark: '#8a5f2c',
  steel: '#7d8aa0',
  rope: '#d9c08a',
  bolt: '#3a2c1c',
  ball: '#e5534b',
  wheel: '#33415c',
  cargo: '#f2c94c',
  panel: '#20242eee',
  panelEdge: '#4a5468',
  text: '#f4f7fa',
  muted: '#aab4c2',
  accent: '#ffd94d',
  toolbar: '#232936f2',
  toolbarEdge: '#3d475c',
  button: '#313a4d',
  buttonHot: '#e8a13a',
  flag: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'bridgeworks.best';

/** The toolbar tools, in order: key, label, shortcut and the hint shown while it is armed. */
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', hint: 'Drag between two points to join them with a wooden beam' },
  { id: 'plank', label: 'Plank', key: '2', hint: 'Click to lay a stiff plank, or drag to aim it' },
  { id: 'rope', label: 'Rope', key: '3', hint: 'Drag to hang a rope: it holds when pulled, never when pushed' },
  { id: 'ball', label: 'Ball', key: '4', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', key: '5', hint: 'Click to drop a heavy wheel' },
  { id: 'anchor', label: 'Anchor', key: '6', hint: 'Click a joint to pin it in the air, or free it again' },
  { id: 'bomb', label: 'Bomb', key: '7', hint: 'Click to blast everything nearby' },
  { id: 'erase', label: 'Erase', key: '8', hint: 'Click a part to remove it' },
];

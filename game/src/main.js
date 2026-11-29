// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between three screens: title, play and paused.
//
// ?seed=N fixes the build. ?shot=start|bridge|collapse|flight (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playBoom, playClick, playFanfare, playSnap } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function cycleGravity() {
    const order = ['normal', 'low', 'zero'];
    const next = order[(order.indexOf(world.state.gravityMode) + 1) % order.length];
    world.state.gravityMode = next;
    world.say(`Gravity: ${next}.`);
    playClick();
  }

  function cycleWind() {
    const order = ['off', 'breeze', 'gale'];
    const next = order[(order.indexOf(world.state.windMode) + 1) % order.length];
    world.state.windMode = next;
    world.say(`Wind: ${next}.`);
    playClick();
  }

  const input = createInput(canvas, world, renderer.view, {
    sample: () => {
      world.buildSampleBridge();
      playClick();
    },
    launch: () => {
      world.launchCargo();
      playClick();
    },
    togglePause: () => {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        world.state.paused = true;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        world.state.paused = false;
        announce('Playing.');
      }
      playClick();
    },
    clear: () => {
      world.clearAll();
      playClick();
    },
    reset: () => {
      world.reset();
      screen = SCREEN_TITLE;
      announce('Bridgeworks. Press Space or click to start.');
    },
    cycleGravity,
    cycleWind,
    dropBall: (x, y) => {
      world.dropBall(x, y);
      playClick();
    },
    dropWheel: (x, y) => {
      world.dropWheel(x, y);
      playClick();
    },
    explode: (x, y) => {
      world.explode(x, y);
      playBoom();
    },
    erase: (x, y) => {
      if (world.eraseAt(x, y)) playClick();
    },
    anchor: (x, y) => {
      if (world.toggleAnchor(x, y)) playClick();
    },
    plank: (x, y, angle) => {
      world.buildPlank(x, y, angle);
      playClick();
    },
    join: (x1, y1, x2, y2, kind) => {
      if (kind === 'rope') world.buildRope(x1, y1, x2, y2);
      else world.buildBeam(x1, y1, x2, y2);
      playClick();
    },
  });

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Build a bridge, then launch the cargo with T.');
  }

  function stepWorld() {
    const events = world.step(STEP);
    if (events.broke.length > 0) playSnap();
    if (events.delivered) playFanfare();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY && !world.state.paused) {
      while (accumulator >= STEP) {
        stepWorld();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, input.drag.active ? input.drag : null);
  }

  // Leaving the tab pauses a running game rather than letting the bridge fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Bridgeworks. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

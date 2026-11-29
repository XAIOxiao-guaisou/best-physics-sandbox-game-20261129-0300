// The screenshot scenes behind ?shot=start|bridge|collapse|flight. Each one builds with the
// real tools and plays the real rules forward from a fresh world for a fixed number of steps,
// so the frame is what a short game really looks like and the same seed always gives the same
// frame.
import { FIELD, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Step the world forward until `done` says stop, or the step budget runs out. */
function runUntil(world, done, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    world.step(STEP);
    if (done(world)) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score to
 * show. Any other name is the start scene.
 */
export function stageShot(name, world) {
  if (name === 'bridge') {
    world.buildSampleBridge();
    const cargo = world.launchCargo();
    runUntil(world, () => !world.physics.balls.includes(cargo) || cargo.x > 620, 60 * 12);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'collapse') {
    world.buildTower();
    // Knock it down for real: free the pinned base, cut the two lowest diagonals,
    // and shove the top sideways, then let gravity and snapping beams do the rest.
    for (const point of world.physics.points) {
      if (point.pinned) {
        point.pinned = false;
        point.invMass = 1;
      }
    }
    let cut = 0;
    for (let i = world.physics.sticks.length - 1; i >= 0 && cut < 2; i -= 1) {
      const stick = world.physics.sticks[i];
      const low = stick.a.y > FIELD.groundY - 120 && stick.b.y > FIELD.groundY - 120;
      const diagonal = Math.abs(stick.a.x - stick.b.x) > 20 && Math.abs(stick.a.y - stick.b.y) > 20;
      if (low && diagonal) {
        world.physics.sticks.splice(i, 1);
        cut += 1;
      }
    }
    for (const point of world.physics.points) {
      if (point.y < 380) point.px = point.x - 6;
    }
    world.say('The tower is coming down!');
    runUntil(world, () => false, 62);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'flight') {
    const cart = world.buildRamp();
    runUntil(world, () => cart.x > 520 && cart.y < 590, 60 * 6);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  world.buildSampleBridge();
  world.launchCargo();
  runUntil(world, () => false, 30);
  return { screen: SCREEN_TITLE, best: 0 };
}

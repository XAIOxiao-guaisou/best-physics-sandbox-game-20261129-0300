// The scene: the terrain, what the player has built, the tools that build it, and the two
// goals that make it a game: deliver cargo balls to the flag, and build above the height line.
// The physics owns the motion; this file owns the meaning.
import {
  CARGO_GOAL, CARGO_SPAWN, COST, FIELD, FLAG_X, GAP, GRAVITY, HEIGHT_LINE_Y,
  PARTS_BUDGET, WIND,
} from './config.js';
import { createPhysics } from './physics.js';
import { createRandom } from './random.js';

/** The ground as segments: flat banks, a chasm between them, and the pit floor below. */
export const TERRAIN = [
  { x1: 0, y1: FIELD.groundY, x2: GAP.left, y2: FIELD.groundY },
  { x1: GAP.left, y1: FIELD.groundY, x2: GAP.left, y2: FIELD.height },
  { x1: GAP.left, y1: FIELD.height, x2: GAP.right, y2: FIELD.height },
  { x1: GAP.right, y1: FIELD.height, x2: GAP.right, y2: FIELD.groundY },
  { x1: GAP.right, y1: FIELD.groundY, x2: FIELD.width, y2: FIELD.groundY },
];

const SNAP = 26;

export function createWorld(seed) {
  const random = createRandom(seed);
  const physics = createPhysics(random);
  const state = {
    tool: 'beam',
    score: 0,
    deliveries: 0,
    partsUsed: 0,
    paused: false,
    gravityMode: 'normal',
    windMode: 'off',
    message: 'Build a bridge across the gap, then launch the cargo.',
    messageUntil: 0,
    elapsed: 0,
    heightHeld: 0,
    heightDone: false,
    best: 0,
    sampleBuilt: false,
  };

  function gravity() {
    return GRAVITY[state.gravityMode] ?? GRAVITY.normal;
  }

  function wind() {
    return WIND[state.windMode] ?? 0;
  }

  function say(text, seconds = 4) {
    state.message = text;
    state.messageUntil = state.elapsed + seconds;
  }

  function nearestPoint(x, y, radius = SNAP) {
    let found = null;
    let best = radius;
    for (const point of physics.points) {
      const d = Math.hypot(point.x - x, point.y - y);
      if (d < best) {
        best = d;
        found = point;
      }
    }
    return found;
  }

  function nearestStick(x, y, radius = 14) {
    let found = null;
    let best = radius;
    for (const stick of physics.sticks) {
      const mx = (stick.a.x + stick.b.x) / 2;
      const my = (stick.a.y + stick.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < best) {
        best = d;
        found = stick;
      }
    }
    return found;
  }

  function nearestBall(x, y, radius = 30) {
    let found = null;
    let best = radius;
    for (const ball of physics.balls) {
      const d = Math.hypot(ball.x - x, ball.y - y);
      if (d < best + ball.radius) {
        best = d;
        found = ball;
      }
    }
    return found;
  }

  function overBudget(cost) {
    return state.partsUsed + cost > PARTS_BUDGET;
  }

  /** Join two points with a stick, counting the part against the budget. */
  function join(a, b, kind) {
    if (overBudget(COST[kind] ?? 1)) {
      say('Out of parts! Erase something or press C to clear.');
      return null;
    }
    const stick = physics.addStick(a, b, kind);
    if (stick) state.partsUsed += COST[kind] ?? 1;
    return stick;
  }

  function buildBeam(x1, y1, x2, y2) {
    const a = nearestPoint(x1, y1) ?? physics.addPoint(x1, y1);
    const b = nearestPoint(x2, y2) ?? physics.addPoint(x2, y2);
    if (a === b) return null;
    return join(a, b, 'beam');
  }

  function buildPlank(x, y, angle = 0) {
    const half = 46;
    const dx = Math.cos(angle) * half;
    const dy = Math.sin(angle) * half;
    const a = physics.addPoint(x - dx, y - dy);
    const b = physics.addPoint(x + dx, y + dy);
    return join(a, b, 'plank');
  }

  function buildRope(x1, y1, x2, y2) {
    const a = nearestPoint(x1, y1) ?? physics.addPoint(x1, y1);
    const b = nearestPoint(x2, y2) ?? physics.addPoint(x2, y2);
    if (a === b) return null;
    return join(a, b, 'rope');
  }

  function dropBall(x, y) {
    if (overBudget(COST.ball)) {
      say('Out of parts! Erase something or press C to clear.');
      return null;
    }
    state.partsUsed += COST.ball;
    return physics.addBall(x, y, 16, 'ball');
  }

  function dropWheel(x, y) {
    if (overBudget(COST.wheel)) {
      say('Out of parts! Erase something or press C to clear.');
      return null;
    }
    state.partsUsed += COST.wheel;
    return physics.addBall(x, y, 22, 'wheel');
  }

  /** The cargo ball the player must get to the flag. */
  function launchCargo() {
    const cargo = physics.addBall(CARGO_SPAWN.x, CARGO_SPAWN.y, 18, 'cargo');
    cargo.px = cargo.x - 11;
    say('Cargo rolling! Get it to the flag on the far bank.');
    return cargo;
  }

  function toggleAnchor(x, y) {
    const point = nearestPoint(x, y, 30);
    if (!point) return false;
    point.pinned = !point.pinned;
    point.invMass = point.pinned ? 0 : 1;
    point.px = point.x;
    point.py = point.y;
    say(point.pinned ? 'Joint pinned in the air.' : 'Joint freed.');
    return true;
  }

  function explode(x, y) {
    const radius = 170;
    const power = 900;
    for (const point of physics.points) {
      if (point.pinned) continue;
      const dx = point.x - x;
      const dy = point.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const push = power * (1 - d / radius);
        point.px -= (dx / d) * push * 0.016;
        point.py -= (dy / d) * push * 0.016;
      }
    }
    for (const ball of physics.balls) {
      const dx = ball.x - x;
      const dy = ball.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const push = power * (1 - d / radius);
        ball.px -= (dx / d) * push * 0.016;
        ball.py -= (dy / d) * push * 0.016;
      }
    }
    physics.spawnDebris(x, y, '#e5534b', 14);
    physics.spawnDebris(x, y, '#ffd94d', 10);
  }

  function eraseAt(x, y) {
    const ball = nearestBall(x, y, 26);
    if (ball) {
      physics.removeBall(ball);
      state.partsUsed = Math.max(0, state.partsUsed - COST.ball);
      return true;
    }
    const point = nearestPoint(x, y, 30);
    if (point) {
      const sticks = physics.sticks.filter((s) => s.a === point || s.b === point).length;
      physics.removePoint(point);
      state.partsUsed = Math.max(0, state.partsUsed - sticks);
      return true;
    }
    const stick = nearestStick(x, y, 18);
    if (stick) {
      physics.removeStick(stick);
      state.partsUsed = Math.max(0, state.partsUsed - (COST[stick.kind] ?? 1));
      return true;
    }
    return false;
  }

  function clearAll() {
    physics.points.length = 0;
    physics.sticks.length = 0;
    physics.balls.length = 0;
    physics.particles.length = 0;
    state.partsUsed = 0;
    state.sampleBuilt = false;
    say('Cleared. Build something new.');
  }

  function reset() {
    clearAll();
    state.score = 0;
    state.deliveries = 0;
    state.heightHeld = 0;
    state.heightDone = false;
    state.elapsed = 0;
  }

  /** A starter bridge across the gap: two rails with a truss beneath, anchored at both banks. */
  function buildSampleBridge() {
    clearAll();
    const top = FIELD.groundY - 6;
    const bottom = FIELD.groundY + 58;
    const left = GAP.left - 30;
    const right = GAP.right + 30;
    const span = right - left;
    const bays = 6;
    const topPts = [];
    const botPts = [];
    for (let i = 0; i <= bays; i += 1) {
      const x = left + (span * i) / bays;
      const tp = physics.addPoint(x, top, i === 0 || i === bays);
      const bp = physics.addPoint(x, bottom);
      topPts.push(tp);
      botPts.push(bp);
      if (i > 0) {
        physics.addStick(topPts[i - 1], tp, 'beam');
        physics.addStick(botPts[i - 1], bp, 'beam');
        physics.addStick(topPts[i - 1], bp, 'beam');
        physics.addStick(botPts[i - 1], tp, 'beam');
      }
      physics.addStick(tp, bp, 'beam');
      state.partsUsed += 5;
    }
    state.sampleBuilt = true;
    say('Sample bridge built. Launch the cargo (T) and watch it cross.');
    return true;
  }

  /** A tall tower of beams on the left bank, built to fall. */
  function buildTower() {
    clearAll();
    const baseY = FIELD.groundY - 6;
    const cx = 210;
    const levels = 8;
    const half = 52;
    let prevLeft = null;
    let prevRight = null;
    for (let level = 0; level < levels; level += 1) {
      const y = baseY - level * 52;
      const shrink = 1 - level * 0.06;
      const left = physics.addPoint(cx - half * shrink, y, level === 0);
      const right = physics.addPoint(cx + half * shrink, y, level === 0);
      physics.addStick(left, right, 'beam');
      if (prevLeft) {
        physics.addStick(prevLeft, left, 'beam');
        physics.addStick(prevRight, right, 'beam');
        physics.addStick(prevLeft, right, 'beam');
        physics.addStick(prevRight, left, 'beam');
      }
      prevLeft = left;
      prevRight = right;
      state.partsUsed += 5;
    }
    const top = physics.addPoint(cx, baseY - levels * 52 - 20);
    physics.addStick(prevLeft, top, 'beam');
    physics.addStick(prevRight, top, 'beam');
    state.partsUsed += 2;
    say('Tower built. Now knock it down!');
    return true;
  }

  /** A launch ramp on the left bank and a wheeled cart ready to fly the gap. */
  function buildRamp() {
    clearAll();
    const rampTop = physics.addPoint(300, FIELD.groundY - 150, true);
    const rampMid = physics.addPoint(360, FIELD.groundY - 70);
    const rampBase = physics.addPoint(420, FIELD.groundY - 6, true);
    physics.addStick(rampTop, rampMid, 'plank');
    physics.addStick(rampMid, rampBase, 'plank');
    const support = physics.addPoint(360, FIELD.groundY - 6, true);
    physics.addStick(rampMid, support, 'beam');
    const cart = physics.addBall(270, FIELD.groundY - 190, 22, 'wheel');
    cart.px = cart.x - 13;
    cart.py = cart.y + 7;
    state.partsUsed += 6;
    say('Cart ready. Watch it fly the gap!');
    return cart;
  }

  /** One fixed step: run the physics, then judge the goals. Returns what happened. */
  function step(dt) {
    state.elapsed += dt;
    const events = physics.step(dt, gravity(), wind(), TERRAIN);
    let delivered = false;
    for (let i = physics.balls.length - 1; i >= 0; i -= 1) {
      const ball = physics.balls[i];
      if (ball.kind === 'cargo' && ball.x > FLAG_X && ball.y > FIELD.groundY - 40) {
        physics.removeBall(ball);
        physics.spawnSparkle(ball.x, ball.y - 20, '#ffd94d', 18);
        state.deliveries += 1;
        state.score += 100;
        delivered = true;
        say(
          state.deliveries >= CARGO_GOAL
            ? `All ${CARGO_GOAL} cargo delivered! You win the sandbox.`
            : `Cargo delivered! ${state.deliveries} of ${CARGO_GOAL}. Launch another (T).`,
          5,
        );
      } else if (ball.y > FIELD.height - ball.radius - 2 && ball.x > GAP.left && ball.x < GAP.right) {
        // Lost in the chasm.
        physics.removeBall(ball);
        if (ball.kind === 'cargo') say('Cargo lost in the chasm. Build a stronger bridge and try again (T).');
      }
    }
    // Height goal: hold any joint above the line for three seconds.
    if (!state.heightDone) {
      const high = physics.points.some((p) => p.y < HEIGHT_LINE_Y);
      state.heightHeld = high ? state.heightHeld + dt : 0;
      if (state.heightHeld > 3) {
        state.heightDone = true;
        state.score += 50;
        say('Tower held above the line! +50 points.', 5);
      }
    }
    if (state.score > state.best) state.best = state.score;
    return { ...events, delivered };
  }

  return {
    state, physics, random,
    gravity, wind, say,
    nearestPoint, nearestStick, nearestBall,
    join, buildBeam, buildPlank, buildRope, dropBall, dropWheel,
    launchCargo, toggleAnchor, explode, eraseAt,
    clearAll, reset, buildSampleBridge, buildTower, buildRamp,
    step,
  };
}

// The physics: verlet points joined by sticks, plus rolling balls. Nothing here knows about
// the screen, the tools or the score: it moves points and balls, bends and breaks sticks, and
// reports what snapped so the world can play a sound and count the damage.
import { BREAK_STRAIN, FIELD } from './config.js';

const ITERATIONS = 4;
const DAMPING = 0.999;
const BALL_DAMPING = 0.998;

/** Distance from a point to a segment, with the closest point on the segment. */
function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t, t };
}

export function createPhysics(random) {
  const points = [];
  const sticks = [];
  const balls = [];
  const particles = [];

  function addPoint(x, y, pinned = false) {
    const point = { x, y, px: x, py: y, invMass: pinned ? 0 : 1, pinned };
    points.push(point);
    return point;
  }

  function addStick(a, b, kind = 'beam') {
    const rest = Math.hypot(b.x - a.x, b.y - a.y);
    if (rest < 4) return null;
    const stick = { a, b, rest, kind, strain: 0, age: 0 };
    sticks.push(stick);
    return stick;
  }

  function addBall(x, y, radius, kind = 'ball') {
    const ball = { x, y, px: x - 2, py: y, radius, kind };
    balls.push(ball);
    return ball;
  }

  function removePoint(point) {
    for (let i = sticks.length - 1; i >= 0; i -= 1) {
      if (sticks[i].a === point || sticks[i].b === point) sticks.splice(i, 1);
    }
    const at = points.indexOf(point);
    if (at >= 0) points.splice(at, 1);
  }

  function removeStick(stick) {
    const at = sticks.indexOf(stick);
    if (at >= 0) sticks.splice(at, 1);
  }

  function removeBall(ball) {
    const at = balls.indexOf(ball);
    if (at >= 0) balls.splice(at, 1);
  }

  function spawnDebris(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 40 + random() * 160;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0.5 + random() * 0.5,
        age: 0,
        size: 2 + random() * 3,
        color,
      });
    }
  }

  function spawnSparkle(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: x + (random() - 0.5) * 60,
        y: y + (random() - 0.5) * 40,
        vx: (random() - 0.5) * 40,
        vy: -40 - random() * 80,
        life: 0.8 + random() * 0.6,
        age: 0,
        size: 2 + random() * 3,
        color,
      });
    }
  }

  /** Push a circle out of a segment, with a little friction along it. */
  function collideCircleSegment(ball, ax, ay, bx, by) {
    const near = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
    const dx = ball.x - near.x;
    const dy = ball.y - near.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= ball.radius || dist === 0) return;
    const push = (ball.radius - dist) / dist;
    ball.x += dx * push;
    ball.y += dy * push;
    // Kill the velocity into the surface, keep most of the slide along it.
    const vx = ball.x - ball.px;
    const vy = ball.y - ball.py;
    const nx = dx / dist;
    const ny = dy / dist;
    const into = vx * nx + vy * ny;
    if (into < 0) {
      ball.px = ball.x - (vx - nx * into * 1.4);
      ball.py = ball.y - (vy - ny * into * 1.4);
    }
  }

  function collidePointSegment(point, ax, ay, bx, by, radius) {
    const near = closestOnSegment(point.x, point.y, ax, ay, bx, by);
    const dx = point.x - near.x;
    const dy = point.y - near.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= radius || dist === 0) return;
    point.x += (dx / dist) * (radius - dist);
    point.y += (dy / dist) * (radius - dist);
  }

  /** One fixed step of the whole simulation against the terrain segments. */
  function step(dt, gravity, wind, terrain) {
    const g = gravity * dt * dt;
    const events = { broke: [] };
    for (const point of points) {
      if (point.pinned) {
        point.px = point.x;
        point.py = point.y;
        continue;
      }
      const vx = (point.x - point.px) * DAMPING;
      const vy = (point.y - point.py) * DAMPING;
      point.px = point.x;
      point.py = point.y;
      point.x += vx + wind * dt * dt;
      point.y += vy + g;
    }
    for (const ball of balls) {
      const vx = (ball.x - ball.px) * BALL_DAMPING;
      const vy = (ball.y - ball.py) * BALL_DAMPING;
      ball.px = ball.x;
      ball.py = ball.y;
      ball.x += vx + wind * dt * dt;
      ball.y += vy + g;
      if (ball.x < ball.radius) ball.x = ball.radius;
      if (ball.x > FIELD.width - ball.radius) ball.x = FIELD.width - ball.radius;
    }

    for (let iter = 0; iter < ITERATIONS; iter += 1) {
      for (const stick of sticks) {
        const dx = stick.b.x - stick.a.x;
        const dy = stick.b.y - stick.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        // A rope only pulls: slack rope does nothing.
        if (stick.kind === 'rope' && dist <= stick.rest) continue;
        const diff = (dist - stick.rest) / dist;
        const wSum = stick.a.invMass + stick.b.invMass;
        if (wSum === 0) continue;
        const ka = stick.a.invMass / wSum;
        const kb = stick.b.invMass / wSum;
        stick.a.x += dx * diff * ka;
        stick.a.y += dy * diff * ka;
        stick.b.x -= dx * diff * kb;
        stick.b.y -= dy * diff * kb;
      }
      for (const ball of balls) {
        for (const seg of terrain) collideCircleSegment(ball, seg.x1, seg.y1, seg.x2, seg.y2);
        for (const stick of sticks) {
          collideCircleSegment(ball, stick.a.x, stick.a.y, stick.b.x, stick.b.y);
        }
      }
      for (const point of points) {
        if (point.pinned) continue;
        for (const seg of terrain) collidePointSegment(point, seg.x1, seg.y1, seg.x2, seg.y2, 5);
        if (point.y > FIELD.height - 4) point.y = FIELD.height - 4;
        if (point.x < 0) point.x = 0;
        if (point.x > FIELD.width) point.x = FIELD.width;
      }
      for (let i = 0; i < balls.length; i += 1) {
        for (let j = i + 1; j < balls.length; j += 1) {
          const a = balls[i];
          const b = balls[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const min = a.radius + b.radius;
          if (dist >= min || dist === 0) continue;
          const push = (min - dist) / dist / 2;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }

    // Strain and breaking, after the constraints have settled.
    for (let i = sticks.length - 1; i >= 0; i -= 1) {
      const stick = sticks[i];
      stick.age += dt;
      const dist = Math.hypot(stick.b.x - stick.a.x, stick.b.y - stick.a.y);
      stick.strain = Math.abs(dist - stick.rest) / stick.rest;
      const limit = BREAK_STRAIN[stick.kind] ?? 0.3;
      if (stick.age > 0.25 && stick.strain > limit) {
        const mx = (stick.a.x + stick.b.x) / 2;
        const my = (stick.a.y + stick.b.y) / 2;
        sticks.splice(i, 1);
        events.broke.push({ x: mx, y: my, kind: stick.kind });
        spawnDebris(mx, my, '#8a5f2c', 5);
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += gravity * dt * 0.6;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    return events;
  }

  return {
    points, sticks, balls, particles,
    addPoint, addStick, addBall,
    removePoint, removeStick, removeBall,
    spawnDebris, spawnSparkle,
    step,
  };
}

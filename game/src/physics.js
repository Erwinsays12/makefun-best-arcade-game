// Physics: the comet's thrust, damping and gravity, plus the circle tests the world uses.
// The field wraps at the edges, the classic arcade way: fly off one side, come back the other.
import { FIELD, COMET, GRAVITY } from './config.js';

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function circlesHit(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy < r * r;
}

/** Advance the comet one step: thrust, planet gravity, damping, then move and wrap. */
export function stepComet(comet, thrustX, thrustY, planets, dt) {
  comet.vx += thrustX * COMET.thrust * dt;
  comet.vy += thrustY * COMET.thrust * dt;
  for (const planet of planets) {
    const dx = planet.x - comet.x;
    const dy = planet.y - comet.y;
    const d = Math.max(Math.hypot(dx, dy), planet.r * GRAVITY.minDistanceFactor);
    const accel = Math.min(planet.gm / (d * d), GRAVITY.maxAccel);
    comet.vx += (dx / d) * accel * dt;
    comet.vy += (dy / d) * accel * dt;
  }
  const damp = Math.exp(-COMET.damping * dt);
  comet.vx *= damp;
  comet.vy *= damp;
  const speed = Math.hypot(comet.vx, comet.vy);
  if (speed > COMET.maxSpeed) {
    comet.vx = (comet.vx / speed) * COMET.maxSpeed;
    comet.vy = (comet.vy / speed) * COMET.maxSpeed;
  }
  comet.x += comet.vx * dt;
  comet.y += comet.vy * dt;
  if (comet.x < 0) comet.x += FIELD.width;
  if (comet.x >= FIELD.width) comet.x -= FIELD.width;
  if (comet.y < 0) comet.y += FIELD.height;
  if (comet.y >= FIELD.height) comet.y -= FIELD.height;
}

/** Move an asteroid one step (straight drift, slow spin) and wrap it at the edges. */
export function stepAsteroid(asteroid, dt) {
  asteroid.x += asteroid.vx * dt;
  asteroid.y += asteroid.vy * dt;
  asteroid.rot += asteroid.vr * dt;
  if (asteroid.x < -asteroid.r) asteroid.x += FIELD.width + asteroid.r * 2;
  if (asteroid.x > FIELD.width + asteroid.r) asteroid.x -= FIELD.width + asteroid.r * 2;
  if (asteroid.y < -asteroid.r) asteroid.y += FIELD.height + asteroid.r * 2;
  if (asteroid.y > FIELD.height + asteroid.r) asteroid.y -= FIELD.height + asteroid.r * 2;
}

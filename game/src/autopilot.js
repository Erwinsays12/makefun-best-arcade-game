// Autopilot: the screenshot scenes play the real rules forward with this pilot, so a
// screenshot is what a short game really looks like. Each step it tries the nine thrust
// directions, simulates the comet ahead for `horizon` seconds, keeps the ones that never
// crash, and among them picks the one that closes on the nearest shard fastest. A short
// horizon plays like a hurried player and gets caught out — that is the game-over scene.
import { COMET, FIELD, STEP } from './config.js';
import { circlesHit, stepComet } from './physics.js';

const DIRECTIONS = [
  { x: 0, y: 0 },
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
  { x: 0.7071, y: 0.7071 }, { x: -0.7071, y: 0.7071 },
  { x: 0.7071, y: -0.7071 }, { x: -0.7071, y: -0.7071 },
];
const SAMPLE = 1 / 30;

/** Seconds until thrusting in `dir` crashes the comet; Infinity when it never does. */
function timeToCrash(state, dir, horizon) {
  const comet = {
    x: state.comet.x, y: state.comet.y, vx: state.comet.vx, vy: state.comet.vy,
  };
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    stepComet(comet, dir.x, dir.y, state.planets, SAMPLE);
    for (const planet of state.planets) {
      if (circlesHit(comet.x, comet.y, COMET.radius, planet.x, planet.y, planet.r)) return t;
    }
    for (const asteroid of state.asteroids) {
      const ax = asteroid.x + asteroid.vx * t;
      const ay = asteroid.y + asteroid.vy * t;
      if (circlesHit(comet.x, comet.y, COMET.radius - 1, ax, ay, asteroid.r - 2)) return t;
    }
  }
  return Infinity;
}

function nearestShard(state) {
  let best = null;
  let bestD = Infinity;
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const d = Math.hypot(shard.x - state.comet.x, shard.y - state.comet.y);
    if (d < bestD) {
      bestD = d;
      best = shard;
    }
  }
  return best;
}

export function autopilotSteer(state, horizon) {
  const comet = state.comet;
  const shard = nearestShard(state);
  const targetX = shard ? shard.x : FIELD.width / 2;
  const targetY = shard ? shard.y : FIELD.height / 2;
  let bestDir = DIRECTIONS[0];
  let bestScore = -Infinity;
  for (const dir of DIRECTIONS) {
    const crashIn = timeToCrash(state, dir, horizon);
    if (crashIn < horizon) continue; // Unsafe: never pick a direction that crashes.
    // Simulate the probe and score it by the CLOSEST it ever gets to the target shard:
    // the comet thrusts hard and overshoots a nearby shard, so the end position alone
    // would tell it to sit still 29 px away forever.
    const probe = { x: comet.x, y: comet.y, vx: comet.vx, vy: comet.vy };
    let closest = Math.hypot(targetX - probe.x, targetY - probe.y);
    for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
      stepComet(probe, dir.x, dir.y, state.planets, SAMPLE);
      const dist = Math.hypot(targetX - probe.x, targetY - probe.y);
      if (dist < closest) closest = dist;
    }
    const score = -closest + (dir.x === 0 && dir.y === 0 ? -8 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }
  // Every direction crashes inside the horizon: pick the one that survives longest.
  if (bestScore === -Infinity) {
    let longest = -1;
    for (const dir of DIRECTIONS) {
      const crashIn = timeToCrash(state, dir, horizon);
      if (crashIn > longest) {
        longest = crashIn;
        bestDir = dir;
      }
    }
  }
  return bestDir;
}

export { STEP };

// World: the game state and its rules. A wave is a set of planets (gravity wells you
// slingshot around), drifting asteroids, and star shards to collect. Collect every shard
// to clear the wave; crash into a planet or an asteroid and you lose a life, with the
// reason shown; a close pass by a planet pays a graze bonus and a speed boost.
import {
  ASTEROID, CHAIN, COMET, FIELD, GRAZE, LIVES, PLANET, SHARD, WAVE, waveCounts, COLORS,
} from './config.js';
import { circlesHit, distance, stepAsteroid, stepComet } from './physics.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_GRAZE = 2;
export const EVENT_CRASH = 4;
export const EVENT_WAVE_CLEAR = 8;
export const EVENT_OVER = 16;
export const EVENT_RESPAWN = 32;

const SHARD_MIN_GAP = 70;

export function createWorld(random) {
  const state = {
    score: 0,
    chain: 0,
    chainTimer: 0,
    lives: LIVES,
    wave: 1,
    best: 0,
    time: 0,
    comet: freshComet(),
    planets: [],
    asteroids: [],
    shards: [],
    particles: [],
    floaters: [],
    banner: null,
    waveClearTimer: 0,
    deathReason: '',
    shake: 0,
  };

  function freshComet() {
    return {
      x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
      alive: true, respawnTimer: 0, shield: 0, trail: [],
    };
  }

  function spawnExplosion(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const speed = random.range(40, 260);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: random.range(0.4, 0.9), maxLife: 0.9,
        color, size: random.range(2, 5),
      });
    }
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, life: 1.1, maxLife: 1.1, color });
  }

  function placeFree(x, y, gap, others) {
    for (const other of others) {
      if (distance(x, y, other.x, other.y) < gap + (other.r ?? 0)) return false;
    }
    return true;
  }

  function spawnWave(wave) {
    const counts = waveCounts(wave);
    const placed = [];
    state.planets = [];
    for (let i = 0; i < counts.planets; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = random.range(90, FIELD.width - 90);
        y = random.range(110, FIELD.height - 90);
        tries += 1;
      } while (tries < 60 && !placeFree(x, y, 150, placed));
      const r = random.range(PLANET.minRadius, PLANET.maxRadius);
      const palette = COLORS.planetPalette[i % COLORS.planetPalette.length];
      state.planets.push({
        x, y, r, gm: r * PLANET.gmPerRadius, ...palette,
        craters: Array.from({ length: 5 }, () => ({
          dx: random.range(-0.5, 0.5) * r, dy: random.range(-0.5, 0.5) * r, cr: random.range(2, 5),
        })),
        grazeCooldown: 0,
      });
      placed.push({ x, y, r });
    }
    state.asteroids = [];
    for (let i = 0; i < counts.asteroids; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const speed = random.range(ASTEROID.minSpeed, ASTEROID.maxSpeed);
      const r = random.range(ASTEROID.minRadius, ASTEROID.maxRadius);
      const verts = Array.from({ length: 9 }, (_, k) => {
        const a = (k / 9) * Math.PI * 2;
        return { a, d: r * random.range(0.75, 1.15) };
      });
      state.asteroids.push({
        x: random.range(40, FIELD.width - 40), y: random.range(90, FIELD.height - 40),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        r, rot: random.next() * Math.PI * 2, vr: random.range(-0.9, 0.9), verts,
      });
    }
    state.shards = [];
    for (let i = 0; i < counts.shards; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = random.range(40, FIELD.width - 40);
        y = random.range(80, FIELD.height - 40);
        tries += 1;
      } while (tries < 80 && !placeFree(x, y, SHARD_MIN_GAP, [...state.planets, ...state.shards.map((s) => ({ x: s.x, y: s.y, r: 10 }))]));
      state.shards.push({ x, y, phase: random.next() * Math.PI * 2, taken: false, bob: random.range(1.5, 3.5) });
    }
    state.waveClearTimer = 0;
  }

  function reset() {
    state.score = 0;
    state.chain = 0;
    state.chainTimer = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.time = 0;
    state.comet = freshComet();
    state.particles = [];
    state.floaters = [];
    state.banner = null;
    state.deathReason = '';
    state.shake = 0;
    spawnWave(1);
  }

  function crash(reason) {
    state.lives -= 1;
    state.deathReason = reason;
    state.chain = 0;
    state.chainTimer = 0;
    state.shake = 14;
    spawnExplosion(state.comet.x, state.comet.y, '#ffb347', 42);
    spawnExplosion(state.comet.x, state.comet.y, '#eafcff', 20);
    state.comet.alive = false;
    state.comet.trail = [];
    if (state.lives <= 0) return EVENT_CRASH | EVENT_OVER;
    state.comet.respawnTimer = COMET.respawnSeconds;
    return EVENT_CRASH | EVENT_RESPAWN;
  }

  /** Advance the world one fixed step. Returns an event bitmask for sounds and banners. */
  function step(dt, thrustX, thrustY) {
    let events = EVENT_NONE;
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) state.chain = 0;
    }
    for (const planet of state.planets) {
      if (planet.grazeCooldown > 0) planet.grazeCooldown -= dt;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    if (state.banner) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }
    for (const asteroid of state.asteroids) stepAsteroid(asteroid, dt);

    const comet = state.comet;
    if (!comet.alive) {
      comet.respawnTimer -= dt;
      if (comet.respawnTimer <= 0 && state.lives > 0) {
        state.comet = freshComet();
        state.comet.shield = COMET.shieldSeconds;
        state.comet.x = FIELD.width / 2;
        state.comet.y = FIELD.height / 2;
      }
      return events;
    }
    if (comet.shield > 0) comet.shield -= dt;

    stepComet(comet, thrustX, thrustY, state.planets, dt);
    comet.trail.push({ x: comet.x, y: comet.y });
    if (comet.trail.length > 26) comet.trail.shift();
    // Tail sparks while thrusting, so the comet reads as powered, not drifting.
    if ((thrustX !== 0 || thrustY !== 0) && state.particles.length < 240) {
      state.particles.push({
        x: comet.x - thrustX * 12, y: comet.y - thrustY * 12,
        vx: -thrustX * 60 + (random.next() - 0.5) * 30,
        vy: -thrustY * 60 + (random.next() - 0.5) * 30,
        life: 0.35, maxLife: 0.35, color: '#ffb347', size: 2.5,
      });
    }

    if (state.waveClearTimer > 0) {
      state.waveClearTimer -= dt;
      if (state.waveClearTimer <= 0) {
        state.wave += 1;
        spawnWave(state.wave);
        state.banner = { text: `WAVE ${state.wave}`, sub: 'New planets. More shards. Faster rocks.', timer: WAVE.bannerSeconds };
      }
      return events;
    }

    // Shards: collect, grow the chain, pay more for a hot streak.
    for (const shard of state.shards) {
      if (shard.taken) continue;
      if (circlesHit(comet.x, comet.y, COMET.radius + 6, shard.x, shard.y, 10)) {
        shard.taken = true;
        state.chain = Math.min(state.chain + 1, CHAIN.maxMultiplier);
        state.chainTimer = CHAIN.windowSeconds;
        const value = SHARD.value * state.chain;
        state.score += value;
        addFloater(shard.x, shard.y - 14, `+${value}`, '#ffd94a');
        spawnExplosion(shard.x, shard.y, '#ffd94a', 8);
        events |= EVENT_PICKUP;
      }
    }

    // Grazes: a close pass by a planet pays and slings the comet onward.
    if (comet.shield <= 0) {
      for (const planet of state.planets) {
        if (planet.grazeCooldown > 0) continue;
        const d = distance(comet.x, comet.y, planet.x, planet.y);
        if (d < planet.r + COMET.radius + GRAZE.extraRadius && d > planet.r + COMET.radius) {
          planet.grazeCooldown = GRAZE.cooldownSeconds;
          state.score += GRAZE.value;
          const speed = Math.hypot(comet.vx, comet.vy) || 1;
          comet.vx = (comet.vx / speed) * (speed + GRAZE.boost);
          comet.vy = (comet.vy / speed) * (speed + GRAZE.boost);
          addFloater(comet.x, comet.y - 20, `GRAZE +${GRAZE.value}`, '#7fe7ff');
          events |= EVENT_GRAZE;
        }
      }
    }

    // Crashes: a planet or an asteroid ends the comet. The shield forgives the respawn.
    if (comet.shield <= 0) {
      for (const planet of state.planets) {
        if (circlesHit(comet.x, comet.y, COMET.radius, planet.x, planet.y, planet.r)) {
          return events | crash('CRASHED INTO A PLANET');
        }
      }
      for (const asteroid of state.asteroids) {
        if (circlesHit(comet.x, comet.y, COMET.radius - 1, asteroid.x, asteroid.y, asteroid.r - 2)) {
          return events | crash('SHATTERED BY AN ASTEROID');
        }
      }
    }

    if (state.shards.every((s) => s.taken)) {
      const bonus = WAVE.clearBonus + WAVE.clearBonusPerWave * state.wave;
      state.score += bonus;
      state.banner = { text: 'WAVE CLEAR', sub: `Bonus +${bonus} — next wave incoming`, timer: WAVE.bannerSeconds };
      state.waveClearTimer = WAVE.bannerSeconds;
      events |= EVENT_WAVE_CLEAR;
    }
    return events;
  }

  reset();
  return { state, reset, step, spawnWave };
}

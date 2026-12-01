// Comet Courier — all tuning numbers in one place. The game is a gravity arcade game:
// you are a comet, you steer with thrust, planets pull you in, you grab star shards,
// and a close pass by a planet (a graze) pays extra and slings you onward.
export const FIELD = { width: 960, height: 640 };
export const STEP = 1 / 60;

export const COMET = {
  radius: 10,
  thrust: 460, // px/s^2 while a direction is held
  maxSpeed: 430,
  damping: 0.55, // exponential velocity damping per second
  respawnSeconds: 1.2,
  shieldSeconds: 2.0,
};

export const LIVES = 3;
export const BEST_KEY = 'comet-courier-best';

// Gravity: pull = GM / d^2, clamped so a comet skimming a planet feels a real slingshot
// instead of being flung to infinity. GM is per planet, scaled with its size.
export const GRAVITY = { minDistanceFactor: 1.2, maxAccel: 900 };
export const PLANET = { minRadius: 26, maxRadius: 54, gmPerRadius: 165000 };
export const ASTEROID = { minRadius: 11, maxRadius: 24, minSpeed: 20, maxSpeed: 70 };

export const SHARD = { value: 10, collectRadius: 24, bob: 3 };
export const CHAIN = { windowSeconds: 2.5, maxMultiplier: 8 };
export const GRAZE = { value: 25, extraRadius: 34, cooldownSeconds: 3, boost: 120 };
export const WAVE = { clearBonus: 100, clearBonusPerWave: 25, bannerSeconds: 1.8 };

// Wave N: planets 2..5, asteroids 3..14, shards 8..18.
export function waveCounts(wave) {
  return {
    planets: Math.min(2 + (wave - 1), 5),
    asteroids: Math.min(3 + 2 * (wave - 1), 14),
    shards: Math.min(8 + 2 * (wave - 1), 18),
  };
}

export const COLORS = {
  backgroundTop: '#070a1a',
  backgroundBottom: '#0d1030',
  cometHead: '#eafcff',
  cometCore: '#7fe7ff',
  cometTail: '#ffb347',
  shard: '#ffd94a',
  shardGlow: 'rgba(255, 217, 74, 0.35)',
  planetPalette: [
    { body: '#ff7a3c', dark: '#8f2f10', light: '#ffc46b', ring: true },
    { body: '#2ec4b6', dark: '#0d5c55', light: '#8ef5e4', ring: false },
    { body: '#9b5de5', dark: '#4a1d80', light: '#c9a7ff', ring: true },
    { body: '#e94f64', dark: '#7d1420', light: '#ff9aa8', ring: false },
    { body: '#f1c40f', dark: '#7a5c00', light: '#ffe98a', ring: false },
  ],
  asteroidBody: '#8d7d6b',
  asteroidDark: '#5c5145',
  hudText: '#eafcff',
  hudDim: '#8fa3c8',
  danger: '#ff5a5a',
  banner: '#ffd94a',
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};

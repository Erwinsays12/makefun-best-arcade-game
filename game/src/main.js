// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the wave pattern. ?shot=title|play|graze|over (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, FIELD, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSoundBank } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createWorld, EVENT_CRASH, EVENT_GRAZE, EVENT_OVER, EVENT_PICKUP, EVENT_WAVE_CLEAR } from './world.js';
import { createRenderer } from './render.js';
import { autopilotSteer } from './autopilot.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const sounds = createSoundBank();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let best = readBest();
  let isNewBest = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    isNewBest = false;
    accumulator = 0;
    screen = 'play';
    sounds.unlock();
    sounds.startMusic();
    sounds.click();
    announce('Playing. Three lives. Grab the shards.');
  }

  function endGame() {
    screen = 'over';
    if (world.state.score > best) {
      best = world.state.score;
      isNewBest = true;
      saveBest(best);
    }
    sounds.gameOver();
    announce(`Game over. ${world.state.deathReason}. Final score ${world.state.score}. Best ${best}.`);
  }

  function steerFromInput() {
    const keys = input.keysVector();
    if (keys.x !== 0 || keys.y !== 0) return keys;
    const mouse = input.mouse();
    if (!mouse.down || !mouse.inside) return { x: 0, y: 0 };
    // Mouse steering: the canvas is scaled to the window, so map the cursor into field space.
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    const fx = (mouse.x - ox) / scale;
    const fy = (mouse.y - oy) / scale;
    const dx = fx - world.state.comet.x;
    const dy = fy - world.state.comet.y;
    const len = Math.hypot(dx, dy);
    if (len < 24) return { x: 0, y: 0 };
    return { x: dx / len, y: dy / len };
  }

  function handleEvents(events) {
    if (events & EVENT_PICKUP) sounds.pickup(world.state.chain);
    if (events & EVENT_GRAZE) sounds.graze();
    if (events & EVENT_CRASH) {
      sounds.crash();
      announce(`${world.state.deathReason}. ${world.state.lives} ${world.state.lives === 1 ? 'life' : 'lives'} left.`);
    }
    if (events & EVENT_WAVE_CLEAR) sounds.waveClear();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    for (const action of input.takePressed()) {
      if (action === ACTION_MUTE) {
        const muted = sounds.toggleMute();
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else if (action === ACTION_PAUSE && screen === 'play') {
        screen = 'paused';
        announce('Paused.');
      } else if (action === ACTION_PAUSE && screen === 'paused') {
        screen = 'play';
        announce('Playing.');
      } else if (action === ACTION_CONFIRM && (screen === 'title' || screen === 'over')) {
        startGame();
      } else if (action === ACTION_RESTART && (screen === 'play' || screen === 'over' || screen === 'paused')) {
        startGame();
      }
    }
    if (screen === 'play') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const thrust = steerFromInput();
        handleEvents(world.step(STEP, thrust.x, thrust.y));
        accumulator -= STEP;
      }
    } else if (screen === 'title') {
      // The title screen flies the comet on autopilot, so the backdrop is alive — but
      // the demo never scores, never loses a life and never leaves wave 1: the moment
      // it dies or clears the wave, the backdrop restarts from a fresh world.
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const dir = autopilotSteer(world.state, 0.7);
        world.step(STEP, dir.x, dir.y);
        world.state.score = 0;
        world.state.wave = 1;
        world.state.lives = LIVES;
        world.state.chain = 0;
        world.state.chainTimer = 0;
        if (!world.state.comet.alive || world.state.shards.every((s) => s.taken)) world.reset();
        accumulator -= STEP;
      }
    }
    renderer.draw(world.state, screen, best, isNewBest);
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('mousedown', () => {
    sounds.unlock();
    if (screen === 'title' || screen === 'over') startGame();
    else if (screen === 'paused') screen = 'play';
  });

  announce('Comet Courier. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Screenshot scenes behind ?shot=title|play|graze|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the autopilot, so the
// frame is what a short game really looks like and the same seed always gives the same frame.
import { EVENT_GRAZE, EVENT_OVER } from './world.js';
import { STEP } from './config.js';
import { autopilotSteer } from './autopilot.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 24;
const GRAZE_LIMIT_SECONDS = 90;
const OVER_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.7;
const HORIZON_GRAZE = 0.5;
const HORIZON_OVER = 0.08;

/** Run the world forward with the autopilot until `stop` says so, or the limit is hit. */
function runFor(world, seconds, horizon, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const dir = autopilotSteer(world.state, horizon);
    const events = world.step(STEP, dir.x, dir.y);
    if (stop && stop(events, world.state)) return events;
    if (events & EVENT_OVER) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. Any other name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, HORIZON_PLAY);
    return { screen: 'play', best: world.state.score };
  }
  if (name === 'graze') {
    // A longer, bolder pilot run: stop on the first graze, so the frame shows the
    // GRAZE floater and the comet slinging around a planet.
    runFor(world, GRAZE_LIMIT_SECONDS, HORIZON_GRAZE, (events) => (events & EVENT_GRAZE) !== 0);
    return { screen: 'play', best: world.state.score };
  }
  if (name === 'over') {
    runFor(world, OVER_LIMIT_SECONDS, HORIZON_OVER);
    return { screen: 'over', best: world.state.score };
  }
  runFor(world, TITLE_SECONDS, HORIZON_PLAY);
  // The title screen shows a fresh game: the demo flight behind it never scores.
  world.state.score = 0;
  world.state.wave = 1;
  world.state.lives = 3;
  world.state.chain = 0;
  world.state.chainTimer = 0;
  world.state.banner = null;
  return { screen: 'title', best: 0 };
}

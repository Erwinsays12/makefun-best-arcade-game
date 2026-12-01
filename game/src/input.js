// Input: keyboard held-set plus edge-triggered presses, and mouse steering (hold the
// button and the comet thrusts toward the cursor). Prevents the page from scrolling on
// arrows and space while the game has focus.
import { KEYS } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const CONFIRM_KEYS = ['Enter', 'Space'];
const PAUSE_KEYS = ['KeyP', 'Escape'];
const RESTART_KEYS = ['KeyR'];
const MUTE_KEYS = ['KeyM'];

export function createInput(canvas) {
  const held = new Set();
  const pressed = [];
  let mouse = { x: 0, y: 0, down: false, inside: false };

  function onKeyDown(event) {
    if (event.repeat) return;
    const code = event.code;
    if ([...Object.values(KEYS).flat(), ...CONFIRM_KEYS, ...PAUSE_KEYS, ...RESTART_KEYS, ...MUTE_KEYS].includes(code)) {
      event.preventDefault();
    }
    held.add(code);
    if (CONFIRM_KEYS.includes(code)) pressed.push(ACTION_CONFIRM);
    else if (PAUSE_KEYS.includes(code)) pressed.push(ACTION_PAUSE);
    else if (RESTART_KEYS.includes(code)) pressed.push(ACTION_RESTART);
    else if (MUTE_KEYS.includes(code)) pressed.push(ACTION_MUTE);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  function onBlur() {
    held.clear();
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** Thrust direction from the arrow/WASD keys, as a unit vector (or 0, 0). */
    keysVector() {
      let x = 0;
      let y = 0;
      if (KEYS.left.some((c) => held.has(c))) x -= 1;
      if (KEYS.right.some((c) => held.has(c))) x += 1;
      if (KEYS.up.some((c) => held.has(c))) y -= 1;
      if (KEYS.down.some((c) => held.has(c))) y += 1;
      if (x !== 0 && y !== 0) {
        const len = Math.hypot(x, y);
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    mouse() {
      return mouse;
    },
    /** Actions pressed since the last call, in order. */
    takePressed() {
      return pressed.splice(0, pressed.length);
    },
  };
}

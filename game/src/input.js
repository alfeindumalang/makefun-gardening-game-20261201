// Keyboard and mouse for Kebun Ceria. Both drive the same actions, so a
// full round is winnable with either one alone: arrows move the cursor,
// 1/2/3 pick a seed, Space does the context action, R refills the can.
// The mouse clicks plots, seed cards and the tap directly.
import { CROP_ORDER, PLOTS_PER_BED, BEDS } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_REFILL = 'refill';

/** Plot rectangles, shared with the renderer so clicks land where drawn. */
export function plotRect(index) {
  const bed = Math.floor(index / PLOTS_PER_BED);
  const col = index % PLOTS_PER_BED;
  return { x: 60 + col * 150, y: 150 + bed * 130, w: 132, h: 108 };
}

export function seedCardRect(kind) {
  const i = CROP_ORDER.indexOf(kind);
  return { x: 120 + i * 150, y: 556, w: 132, h: 76 };
}

export function createInput(canvas, hooks) {
  const keys = new Set();
  let mouse = { x: -1, y: -1, inside: false };

  function inside(rect, x, y) {
    return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    keys.add(key);
    if (key === '1' || key === '2' || key === '3') hooks.select(CROP_ORDER[Number(key) - 1]);
    else if (key === ' ' || key === 'enter') hooks.confirm();
    else if (key === 'p' || key === 'escape') hooks.pause();
    else if (key === 'm') hooks.mute();
    else if (key === 'r') hooks.refill();
    else if (key === 'arrowleft' || key === 'a') hooks.move(-1, 0);
    else if (key === 'arrowright' || key === 'd') hooks.move(1, 0);
    else if (key === 'arrowup' || key === 'w') hooks.move(0, -1);
    else if (key === 'arrowdown' || key === 's') hooks.move(0, 1);
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function onMouseMove(event) {
    const p = canvasPoint(event);
    mouse = { x: p.x, y: p.y, inside: true };
    hooks.hover(p.x, p.y);
  }

  function onMouseLeave() {
    mouse = { x: -1, y: -1, inside: false };
  }

  function onClick(event) {
    const p = canvasPoint(event);
    hooks.click(p.x, p.y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('click', onClick);

  return {
    get mouse() {
      return mouse;
    },
    inside,
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseleave', onMouseLeave);
      canvas.removeEventListener('click', onClick);
    },
  };
}

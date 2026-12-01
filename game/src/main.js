// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the weed and rain pattern. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, GOAL_COINS, STEP, TAP, CROP_ORDER } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DENY, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_WATER, EVENT_WEED } from './world.js';
import { createInput, seedCardRect } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** Every sound is one short WebAudio oscillator beep, so the game ships no
 *  audio files and makes no network request. */
const sound = (() => {
  let audio = null;
  let muted = false;
  function context() {
    if (!audio) {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  }
  function beep(freq, seconds, type = 'sine', volume = 0.08) {
    if (muted) return;
    const ac = context();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }
  return {
    plant() { beep(330, 0.12, 'triangle'); },
    water() { beep(520, 0.1, 'sine'); setTimeout(() => beep(660, 0.1, 'sine'), 90); },
    harvest() { beep(523, 0.12, 'triangle'); setTimeout(() => beep(784, 0.16, 'triangle'), 110); },
    weed() { beep(180, 0.12, 'square', 0.05); },
    deny() { beep(140, 0.15, 'square', 0.05); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.2, 'triangle'), i * 140)); },
    lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'sine'), i * 160)); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
  };
})();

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
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { x: -1, y: -1, inside: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Debug hook for the play-test harness: read the live world and screen.
  window.__kebun = { world, get screen() { return screen; } };

  // Screen readers (and anyone watching the page's text) hear screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Bermain. Kumpulkan ${GOAL_COINS} koin sebelum waktu habis.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.coins > best) {
      best = world.state.coins;
      saveBest(best);
    }
    if (world.state.won) {
      sound.win();
      announce(`Panen raya! ${world.state.coins} koin. Skor terbaik ${best}.`);
    } else {
      sound.lose();
      announce(`Musim berakhir. ${world.state.coins} koin. Skor terbaik ${best}.`);
    }
  }

  function playEvents(events) {
    if (events & EVENT_PLANT) sound.plant();
    if (events & EVENT_WATER) sound.water();
    if (events & EVENT_HARVEST) sound.harvest();
    if (events & EVENT_WEED) sound.weed();
    if (events & EVENT_OVER) endGame();
  }

  function doAction() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.act(world.state.cursor);
    if (events === 0) return;
    if (events & EVENT_DENY) sound.deny();
    playEvents(events);
  }

  function moveCursor(dx, dy) {
    if (screen !== SCREEN_PLAY) return;
    const cols = 4;
    const rows = 3;
    const cur = world.state.cursor;
    const col = cur % cols;
    const row = Math.floor(cur / cols);
    const nextCol = Math.min(cols - 1, Math.max(0, col + dx));
    const nextRow = Math.min(rows - 1, Math.max(0, row + dy));
    world.state.cursor = nextRow * cols + nextCol;
  }

  function clickAt(x, y) {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut bermain.');
      return;
    }
    // Tap: refill the can.
    if (x >= TAP.x && x < TAP.x + TAP.w && y >= TAP.y && y < TAP.y + TAP.h) {
      const events = world.refill();
      if (events === 0) return;
      if (events & EVENT_DENY) sound.deny();
      else sound.water();
      return;
    }
    // Seed cards: pick a seed.
    for (const kind of CROP_ORDER) {
      const r = seedCardRect(kind);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
        world.selectSeed(kind);
        announce(`Benih ${kind} dipilih.`);
        return;
      }
    }
    // Plots: the context action.
    const plot = renderer.plotAt(x, y);
    if (plot >= 0) {
      world.state.cursor = plot;
      doAction();
    }
  }

  const input = createInput(canvas, {
    confirm() {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else doAction();
    },
    pause() {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Lanjut bermain.');
      }
    },
    mute() {
      const muted = sound.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    },
    refill() {
      if (screen !== SCREEN_PLAY) return;
      const events = world.refill();
      if (events & EVENT_DENY) sound.deny();
      else if (events) sound.water();
    },
    select(kind) {
      world.selectSeed(kind);
    },
    move(dx, dy) {
      moveCursor(dx, dy);
    },
    hover() {},
    click(x, y) {
      clickAt(x, y);
    },
  });

  // Pause when the window loses focus, so the timer never runs unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda otomatis.');
    }
  });
  window.addEventListener('blur', () => {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda otomatis.');
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        playEvents(world.step(STEP));
        if (screen !== SCREEN_PLAY) break;
      }
    }
    renderer.draw(world.state, screen, best, input.mouse);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Kebun Ceria — the garden itself: beds, plots, crops, weeds, water, the
// season calendar and the win/lose rules. No drawing here and no input here:
// the world only advances when step() is called, so a screenshot scene can
// play it forward as fast as it likes.
import {
  BEDS, PLOTS_PER_BED, PLOT_COUNT, CAN_MAX, CAN_START, CROPS, CROP_ORDER,
  START_SEEDS, SEASON_SEEDS, SEASONS, SEASON_SECONDS, GAME_SECONDS,
  GOAL_COINS, WEED_FIRST_SECONDS, WEED_EVERY_SECONDS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_WEED = 8;
export const EVENT_REFILL = 16;
export const EVENT_SEASON = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;
export const EVENT_DENY = 256;

/** One plot of soil. crop is null on an empty plot. */
function emptyPlot() {
  return { crop: null, weed: false, moisture: 0 };
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    const plots = [];
    for (let i = 0; i < PLOT_COUNT; i += 1) plots.push(emptyPlot());
    return {
      time: 0,
      coins: 0,
      harvested: 0,
      planted: 0,
      watered: 0,
      weedsPulled: 0,
      can: CAN_START,
      seeds: { ...START_SEEDS },
      selected: 'carrot',
      harvest: { carrot: 0, tomato: 0, pumpkin: 0 },
      plots,
      cursor: 0,
      seasonIndex: 0,
      seasonDay: 1,
      nextWeedAt: WEED_FIRST_SECONDS,
      over: false,
      won: false,
      message: '',
      messageAt: 0,
    };
  }

  function season() {
    return SEASONS[state.seasonIndex];
  }

  function setMessage(text) {
    state.message = text;
    state.messageAt = state.time;
  }

  function stageOf(plot) {
    if (!plot.crop) return -1;
    const g = plot.crop.growth;
    if (g < 0.25) return 0;
    if (g < 0.55) return 1;
    if (g < 0.85) return 2;
    return 3;
  }

  /** What the cursor action does on plot `index` right now. */
  function actionFor(index) {
    const plot = state.plots[index];
    if (!plot) return 'none';
    if (plot.weed) return 'weed';
    if (plot.crop) {
      if (plot.crop.growth >= 1) return 'harvest';
      if (plot.moisture < 2) return 'water';
      return 'watered';
    }
    return state.seeds[state.selected] > 0 ? 'plant' : 'noseed';
  }

  /** The context action: plant, water, pull a weed or harvest, on one plot. */
  function act(index) {
    const plot = state.plots[index];
    if (!plot || state.over) return 0;
    const action = actionFor(index);
    if (action === 'weed') {
      plot.weed = false;
      state.weedsPulled += 1;
      setMessage('Gulma dicabut! Bedeng bersih lagi.');
      return EVENT_WEED;
    }
    if (action === 'harvest') {
      const kind = plot.crop.kind;
      const price = CROPS[kind].price;
      state.coins += price;
      state.harvested += 1;
      state.harvest[kind] += 1;
      state.plots[index] = emptyPlot();
      setMessage(`${CROPS[kind].name} dipanen! +${price} koin.`);
      if (state.coins >= GOAL_COINS) {
        state.over = true;
        state.won = true;
        return EVENT_HARVEST | EVENT_WIN | EVENT_OVER;
      }
      return EVENT_HARVEST;
    }
    if (action === 'water') {
      if (state.can <= 0) {
        setMessage('Kaleng air kosong! Isi di keran (R).');
        return EVENT_DENY;
      }
      state.can -= 1;
      plot.moisture = Math.min(2, plot.moisture + 1);
      state.watered += 1;
      setMessage('Disiram! Tanaman tumbuh lebih cepat.');
      return EVENT_WATER;
    }
    if (action === 'plant') {
      const kind = state.selected;
      state.seeds[kind] -= 1;
      state.plots[index] = { crop: { kind, growth: 0, waters: 0 }, weed: false, moisture: 0 };
      state.planted += 1;
      setMessage(`Benih ${CROPS[kind].name} ditanam. Siram supaya tumbuh!`);
      return EVENT_PLANT;
    }
    if (action === 'watered') {
      setMessage('Sudah cukup air. Tunggu tumbuh dulu.');
      return EVENT_DENY;
    }
    setMessage(`Benih ${CROPS[state.selected].name} habis!`);
    return EVENT_DENY;
  }

  /** Refill the watering can at the tap. */
  function refill() {
    if (state.over) return 0;
    if (state.can >= CAN_MAX) {
      setMessage('Kaleng air masih penuh.');
      return EVENT_DENY;
    }
    state.can = CAN_MAX;
    setMessage('Kaleng air diisi penuh di keran.');
    return EVENT_REFILL;
  }

  function selectSeed(kind) {
    if (CROP_ORDER.includes(kind)) state.selected = kind;
  }

  function plantWeed() {
    const candidates = [];
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const plot = state.plots[i];
      if (!plot.weed && plot.crop && plot.crop.growth < 1) candidates.push(i);
    }
    if (candidates.length === 0) return;
    const at = random.pick(candidates);
    state.plots[at].weed = true;
    setMessage('Gulma tumbuh! Cabut sebelum menghambat panen.');
  }

  function advanceSeason() {
    state.seasonIndex += 1;
    state.seasonDay = 1;
    for (const kind of CROP_ORDER) state.seeds[kind] += SEASON_SEEDS[kind];
    setMessage(`Musim ${season().name} tiba! Benih baru: +${SEASON_SEEDS.carrot} wortel, +${SEASON_SEEDS.tomato} tomat, +${SEASON_SEEDS.pumpkin} labu.`);
  }

  /** Advance the world by `dt` seconds. Returns an event bitmask. */
  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;

    // Season changes and the calendar day tick over.
    const nextSeason = Math.min(SEASONS.length - 1, Math.floor(state.time / SEASON_SECONDS));
    if (nextSeason !== state.seasonIndex) {
      advanceSeason();
      events |= EVENT_SEASON;
    }
    state.seasonDay = Math.floor((state.time % SEASON_SECONDS) / (SEASON_SECONDS / 7)) + 1;

    // Rainy season waters every bed a little, on its own.
    if (season().rain) {
      for (const plot of state.plots) {
        if (plot.crop && plot.moisture < 1) plot.moisture = 1;
      }
    }

    // Watered crops grow; weeds freeze the plot they sit on.
    for (const plot of state.plots) {
      const crop = plot.crop;
      if (!crop || crop.growth >= 1 || plot.weed) continue;
      if (plot.moisture > 0) {
        const rate = season().growth / CROPS[crop.kind].growSeconds;
        crop.growth = Math.min(1, crop.growth + rate * dt);
        plot.moisture = Math.max(0, plot.moisture - dt / 12);
      }
    }

    // Weeds arrive on a timer.
    if (state.time >= state.nextWeedAt) {
      plantWeed();
      state.nextWeedAt += WEED_EVERY_SECONDS;
    }

    // The clock running out ends the game.
    if (state.time >= GAME_SECONDS) {
      state.over = true;
      state.won = state.coins >= GOAL_COINS;
      events |= EVENT_OVER;
      if (state.won) events |= EVENT_WIN;
    }
    return events;
  }

  function reset() {
    const fresh = freshState();
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
  }

  return { state, step, reset, act, refill, selectSeed, actionFor, stageOf, season };
}

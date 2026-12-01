// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple gardener: harvest what is ripe, water what is thirsty,
// plant in empty beds, refill the can when it runs low, pull weeds first.
// The frame is what a short game really looks like, and the same seed always
// gives the same frame.
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const HARVEST_SECONDS = 75;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** One gardener decision: the best next action on the whole garden. */
function gardener(world) {
  const state = world.state;
  // Weeds first: they freeze growth.
  for (let i = 0; i < state.plots.length; i += 1) {
    if (state.plots[i].weed) return { act: i };
  }
  // Harvest anything ripe.
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop && plot.crop.growth >= 1) return { act: i };
  }
  // Water the thirstiest planted plot.
  let thirsty = -1;
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop && plot.crop.growth < 1 && plot.moisture < 1) {
      thirsty = i;
      break;
    }
  }
  if (thirsty >= 0) {
    if (state.can <= 0) return { refill: true };
    return { act: thirsty };
  }
  // Plant in the first empty plot, preferring the seed we have most of.
  for (let i = 0; i < state.plots.length; i += 1) {
    if (!state.plots[i].crop) {
      const kinds = ['carrot', 'tomato', 'pumpkin'];
      let best = null;
      for (const kind of kinds) {
        if (state.seeds[kind] > 0 && (best === null || state.seeds[kind] > state.seeds[best])) best = kind;
      }
      if (best === null) return { wait: true };
      return { seed: best, act: i };
    }
  }
  return { wait: true };
}

/** Run the world forward `seconds`, letting the gardener act every SAMPLE
 *  but at most once per ACTION_PAUSE seconds: a real player's pace, so the
 *  scenes spread across the game instead of finishing in one burst. */
const ACTION_PAUSE = 0.5;
function playForward(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  let nextActionAt = 0;
  for (let i = 0; i < steps; i += 1) {
    if (world.state.time >= nextActionAt) {
      const decision = gardener(world);
      if (decision.seed) world.selectSeed(decision.seed);
      if (decision.refill) world.refill();
      else if (decision.act !== undefined) world.act(decision.act);
      nextActionAt = world.state.time + ACTION_PAUSE;
    }
    const events = world.step(SAMPLE);
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play, harvest or end) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playForward(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    playForward(world, HARVEST_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.coins };
  }
  if (name === 'end') {
    playForward(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_OVER, best: world.state.coins };
  }
  playForward(world, START_SECONDS);
  return { screen: SCREEN_TITLE, best: 0 };
}

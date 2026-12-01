// Kebun Ceria — tuning numbers for the whole game. One place to balance
// prices, growth times and the season calendar, so a tweak never hunts
// through the world or the renderer.
export const CANVAS = { width: 1280, height: 720 };

/** Fixed simulation step, seconds. The loop runs the world in these steps. */
export const STEP = 1 / 60;

/** A full game lasts this long; reaching GOAL_COINS before it ends wins. */
export const GAME_SECONDS = 180;
export const GOAL_COINS = 200;

/** The garden: three beds, four plots each. */
export const BEDS = 3;
export const PLOTS_PER_BED = 4;
export const PLOT_COUNT = BEDS * PLOTS_PER_BED;

/** Watering can: how much water it holds and what one watering costs. */
export const CAN_MAX = 10;
export const CAN_START = 10;

/** Crops: name, colour, grow time in seconds of watered growth, waters
 *  needed to finish, sale price, and the seed it starts from. */
export const CROPS = {
  carrot: { name: 'Wortel', color: '#e8702a', leaf: '#3f9e4d', growSeconds: 24, waters: 2, price: 8, seedPrice: 0 },
  tomato: { name: 'Tomat', color: '#d93a2b', leaf: '#2f7d3a', growSeconds: 38, waters: 3, price: 14, seedPrice: 0 },
  pumpkin: { name: 'Labu', color: '#f09a1f', leaf: '#2f7d3a', growSeconds: 55, waters: 4, price: 22, seedPrice: 0 },
};
export const CROP_ORDER = ['carrot', 'tomato', 'pumpkin'];

/** Seeds the player starts with, and the bonus seeds each new season brings. */
export const START_SEEDS = { carrot: 6, tomato: 4, pumpkin: 2 };
export const SEASON_SEEDS = { carrot: 2, tomato: 2, pumpkin: 1 };

/** Growth stages, as fractions of full growth. Stage 3 is ready to harvest. */
export const STAGES = [
  { until: 0.25, label: 'Benih' },
  { until: 0.55, label: 'Tunas' },
  { until: 0.85, label: 'Tumbuh' },
  { until: 1.01, label: 'Siap panen' },
];

/** Four seasons, one per quarter of the game. Each has a growth multiplier
 *  and a short line the calendar shows. Rainy days water the beds for free. */
export const SEASONS = [
  { name: 'Semi', color: '#7bc96f', growth: 1.25, rain: false, tip: 'Tumbuh cepat di musim Semi!' },
  { name: 'Panas', color: '#f2b134', growth: 1.0, rain: false, tip: 'Panas terik: siram lebih sering.' },
  { name: 'Hujan', color: '#4f9fd8', growth: 1.15, rain: true, tip: 'Hujan menyiram bedeng gratis.' },
  { name: 'Gugur', color: '#c97b4a', growth: 0.85, rain: false, tip: 'Gugur: tanaman tumbuh pelan.' },
];
export const SEASON_SECONDS = GAME_SECONDS / SEASONS.length;

/** Weeds: first one appears after this many seconds, then one every interval. */
export const WEED_FIRST_SECONDS = 14;
export const WEED_EVERY_SECONDS = 13;

/** Points the renderer and the input share for the tap (water refill). */
export const TAP = { x: 1004, y: 150, w: 248, h: 180 };

export const BEST_KEY = 'kebun-ceria-best';

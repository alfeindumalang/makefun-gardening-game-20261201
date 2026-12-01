// A tiny seeded random generator (mulberry32) so a screenshot seed always
// replays the same garden: the same weeds, the same rain, the same frame.
export function createRandom(seed) {
  let value = seed >>> 0;
  return {
    next() {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** An integer from 0 to `max` (exclusive). */
    int(max) {
      return Math.floor(this.next() * max);
    },
    /** Pick one element of an array. */
    pick(items) {
      return items[this.int(items.length)];
    },
  };
}

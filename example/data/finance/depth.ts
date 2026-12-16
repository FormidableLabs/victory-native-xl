/**
 * An order book snapshot: 40 bid and 40 ask price levels on a 0.05 price
 * grid around the last close of `sessions.ts`, with the cumulative size at
 * each level (the depth chart's height).
 * Source: synthetic (seed 4103). Units: price in USD, size in shares.
 * Size: 80 levels. Bids carry `bid` and `ask: null`; asks the reverse.
 */
import { lastItem } from "../../utils/arrays";
import { createRandom } from "../seeded";
import { sessions } from "./sessions";

const TICK = 0.05;
const onGrid = (price: number) => Math.round(price * 100) / 100;
/** The best bid: the last session's close, on the 0.05 price grid. */
export const BEST_BID = onGrid(
  Math.round(lastItem(sessions).close / TICK) * TICK,
);
/** The best ask: one tick above the best bid. */
export const BEST_ASK = onGrid(BEST_BID + TICK);
/** Half way between the best bid and the best ask. */
export const MID_PRICE = Math.round(((BEST_BID + BEST_ASK) / 2) * 1000) / 1000;
const LEVELS = 40;
const random = createRandom(4103);

const sizes = (count: number) =>
  Array.from(
    { length: count },
    (_, level) =>
      Math.round(
        (400 +
          level * 90 +
          random.range(0, 900) +
          (random() < 0.08 ? 6_000 : 0)) /
          10,
      ) * 10,
  );

const bidSizes = sizes(LEVELS);
const askSizes = sizes(LEVELS);

export type DepthLevel = {
  price: number;
  bid: number | null;
  ask: number | null;
};

function buildBook() {
  const levels: DepthLevel[] = [];
  let total = 0;
  const bids: DepthLevel[] = [];
  bidSizes.forEach((size, level) => {
    total += size;
    bids.push({
      price: onGrid(BEST_BID - level * TICK),
      bid: total,
      ask: null,
    });
  });
  levels.push(...bids.reverse());
  total = 0;
  askSizes.forEach((size, level) => {
    total += size;
    levels.push({
      price: onGrid(BEST_ASK + level * TICK),
      bid: null,
      ask: total,
    });
  });
  return levels;
}

export const book = buildBook();

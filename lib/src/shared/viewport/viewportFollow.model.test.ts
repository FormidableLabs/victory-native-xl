import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  createViewportModel,
  reduceChartViewport,
  type ViewportEvent,
  type ViewportModel,
} from "./reduceChartViewport";
import { followWindowX } from "./viewportFollow";
import { UNCONSTRAINED } from "./viewportMath";

/**
 * One fixed seed by default, so a failure reproduces. `SEEDS` (a comma list)
 * and `RUNS` search further, as in `yarn test:viewport-sweep`.
 */
const RUNS = Number.isInteger(Number(process.env.RUNS))
  ? Math.max(1, Number(process.env.RUNS))
  : 300;
const SEEDS = String(process.env.SEEDS ?? "")
  .split(",")
  .filter((text) => text.trim() !== "")
  .map(Number)
  .filter((seed) => Number.isInteger(seed));
if (SEEDS.length === 0) SEEDS.push(20261203);

type Op =
  | { kind: "data"; dx: number }
  | { kind: "map"; perX: number; anchorAt: number }
  | { kind: "event"; event: ViewportEvent };

const event = (arb: fc.Arbitrary<ViewportEvent>) =>
  arb.map((each): Op => ({ kind: "event", event: each }));

const pixel = fc.double({ min: -200, max: 200, noNaN: true });
const span = fc
  .tuple(
    fc.double({ min: -2, max: 2, noNaN: true }),
    fc.double({ min: 0.1, max: 2, noNaN: true }),
  )
  .map(([start, length]): [number, number] => [start, start + length]);

/**
 * Data that mostly arrives a step at a time, sometimes in a burst, not at
 * all, or going back; frames of uneven length; and every event that can
 * reach a following view, in any order.
 */
const opArb: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 6,
    arbitrary: fc
      .oneof(
        { weight: 6, arbitrary: fc.constant(1) },
        { weight: 1, arbitrary: fc.constant(0) },
        { weight: 1, arbitrary: fc.integer({ min: 2, max: 30 }) },
        { weight: 1, arbitrary: fc.integer({ min: -5, max: -1 }) },
      )
      .map((dx): Op => ({ kind: "data", dx })),
  },
  {
    weight: 1,
    arbitrary: fc
      .record({
        perX: fc.double({ min: 0.001, max: 0.1, noNaN: true }),
        anchorAt: fc.double({ min: 0.5, max: 1, noNaN: true }),
      })
      .map((map): Op => ({ kind: "map", ...map })),
  },
  {
    weight: 10,
    arbitrary: event(
      fc
        .integer({ min: 0, max: 50 })
        .map((dt): ViewportEvent => ({ type: "SETTLE_FRAME", dt })),
    ),
  },
  {
    weight: 4,
    arbitrary: event(
      fc.oneof(
        fc.constant<ViewportEvent>({ type: "PAN_START" }),
        fc.tuple(pixel, pixel).map(
          ([dx, dy]): ViewportEvent => ({
            type: "PAN_CHANGE",
            dx,
            dy,
            dims: { x: true, y: true },
          }),
        ),
        fc
          .double({ min: -2, max: 2, noNaN: true })
          .map((vx): ViewportEvent => ({ type: "PAN_END", vx, vy: 0 })),
        fc.constant<ViewportEvent>({ type: "CANCEL", gesture: "pan" }),
        fc.constant<ViewportEvent>({
          type: "PINCH_START",
          focalX: 200,
          focalY: 100,
        }),
        fc.double({ min: 0.5, max: 2, noNaN: true }).map(
          (scale): ViewportEvent => ({
            type: "PINCH_CHANGE",
            scale,
            focalX: 200,
            focalY: 100,
            dims: { x: true, y: true },
          }),
        ),
        fc.constant<ViewportEvent>({ type: "PINCH_END" }),
        fc.constant<ViewportEvent>({ type: "CANCEL", gesture: "pinch" }),
        fc.constant<ViewportEvent>({ type: "INTERRUPT" }),
      ),
    ),
  },
  {
    weight: 3,
    arbitrary: event(
      fc.oneof(
        fc.boolean().map((on): ViewportEvent => ({ type: "FOLLOW", on })),
        fc.constant<ViewportEvent>({ type: "FOLLOW_SOURCE_LOST" }),
        fc
          .constantFrom(0, 300)
          .map((duration): ViewportEvent => ({ type: "RESET", duration })),
        fc.tuple(span, fc.constantFrom(0, 200)).map(
          ([x, duration]): ViewportEvent => ({
            type: "SET_WINDOW",
            window: { x },
            duration,
          }),
        ),
        fc.tuple(span, fc.constantFrom(0, 200)).map(
          ([y, duration]): ViewportEvent => ({
            type: "SET_WINDOW",
            window: { y },
            duration,
          }),
        ),
        fc.double({ min: -300, max: 300, noNaN: true }).map(
          (tx): ViewportEvent => ({
            type: "SET_MATRIX",
            kx: 1,
            ky: 1,
            tx,
            ty: 0,
          }),
        ),
        fc.integer({ min: 0, max: 600 }).map(
          (width): ViewportEvent => ({
            type: "LAYOUT",
            left: 20,
            top: 10,
            width,
            height: 200,
          }),
        ),
        fc.constantFrom<ViewportEvent>(
          { type: "CONSTRAINTS", ...UNCONSTRAINED },
          {
            type: "CONSTRAINTS",
            x: { bounds: [-50, 2], minSpan: 0.1, maxSpan: 4 },
            y: { bounds: null, minSpan: 0, maxSpan: Infinity },
          },
          // "data" pan bounds that end at the newest point at mount.
          {
            type: "CONSTRAINTS",
            x: { bounds: [-50, 1], minSpan: 0, maxSpan: Infinity },
            y: { bounds: null, minSpan: 0, maxSpan: Infinity },
          },
        ),
      ),
    ),
  },
);

/** The events that may stop follow mode by intent. */
const pauses = (each: ViewportEvent) =>
  each.type === "PAN_START" ||
  each.type === "PAN_CHANGE" ||
  each.type === "PINCH_START" ||
  each.type === "PINCH_CHANGE" ||
  (each.type === "SET_WINDOW" && each.window.x !== undefined) ||
  (each.type === "SET_MATRIX" && each.lead !== false) ||
  (each.type === "FOLLOW" && !each.on);

const resumes = (each: ViewportEvent) =>
  (each.type === "FOLLOW" && each.on) || each.type === "RESET";

const check = (
  before: ViewportModel,
  after: ViewportModel,
  e: ViewportEvent,
) => {
  const where = JSON.stringify(e);
  // The phase matches the active gestures and the settle.
  expect(after.phase === "gesturing", where).toBe(
    after.active.pan || after.active.pinch,
  );
  expect(after.phase === "settling", where).toBe(after.settle !== null);
  // Both spans are finite and positive.
  for (const [a, b] of [after.window.x, after.window.y]) {
    expect(Number.isFinite(a) && Number.isFinite(b) && b > a, where).toBe(true);
  }
  // Only an intent to follow, with data, runs a follow.
  if (after.settle?.kind === "follow") {
    expect(after.follow?.on, where).toBe(true);
    expect(after.follow?.data, where).not.toBeNull();
  }
  // A FOLLOW_DATA event never moves the window.
  if (e.type === "FOLLOW_DATA")
    expect(after.window, where).toEqual(before.window);
  // Without a join the edge never moves back nor past the newest x,
  // and the window is where the edge puts it (no bound pulls it). A join
  // starts only when the edge is far behind or past the newest x.
  if (
    e.type === "SETTLE_FRAME" &&
    before.settle?.kind === "follow" &&
    after.settle?.kind === "follow" &&
    before.settle.join === null &&
    after.follow!.data === before.follow!.data
  ) {
    const was = before.follow!.motion.right;
    const now = after.follow!.motion.right;
    const data = after.follow!.data!;
    const width = before.window.x[1] - before.window.x[0];
    if (after.settle.join === null) {
      expect(now, where).toBeGreaterThanOrEqual(was);
      if (was <= data.newest) {
        expect(now, where).toBeLessThanOrEqual(data.newest);
      }
      expect(after.window.x, where).toEqual(followWindowX(data, now, width));
    } else {
      expect(
        data.newest < was || data.target - was > (0.25 * width) / data.perX,
        where,
      ).toBe(true);
    }
  }
  // Only an intent stops follow mode, and only FOLLOW or RESET resumes it.
  const on = before.follow?.on ?? false;
  const nowOn = after.follow?.on ?? false;
  if (on && !nowOn) expect(pauses(e), where).toBe(true);
  if (!on && nowOn) expect(resumes(e), where).toBe(true);
};

describe("follow mode model", () => {
  it.each(SEEDS)(
    "keeps the follow and phase invariants under hostile sequences (seed %i)",
    (seed) => {
      fc.assert(
        fc.property(
          fc.array(opArb, { minLength: 1, maxLength: 120 }),
          fc.integer({ min: 0, max: 5 }),
          (ops, delay) => {
            let model = reduceChartViewport(
              createViewportModel({
                left: 20,
                top: 10,
                width: 400,
                height: 200,
              }),
              { type: "FOLLOW", on: true },
            );
            let newest = 1000;
            let map = { perX: 0.01, anchorAt: 1 };
            const send = (e: ViewportEvent) => {
              const next = reduceChartViewport(model, e);
              check(model, next, e);
              model = next;
            };
            send({
              type: "FOLLOW_DATA",
              newest,
              target: newest - delay,
              anchor: newest - delay,
              ...map,
            });
            for (const op of ops) {
              if (op.kind === "event") {
                send(op.event);
                continue;
              }
              if (op.kind === "data") newest += op.dx;
              else map = { perX: op.perX, anchorAt: op.anchorAt };
              send({
                type: "FOLLOW_DATA",
                newest,
                target: newest - delay,
                anchor: 1000 - delay,
                ...map,
              });
            }
          },
        ),
        { seed, numRuns: RUNS },
      );
    },
  );
});

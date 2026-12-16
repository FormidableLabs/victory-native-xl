import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  createViewportModel,
  reduceChartViewport,
  type ViewportEvent,
  type ViewportModel,
} from "./reduceChartViewport";
import {
  followArrival,
  followRight,
  followWindowX,
  stepFollowMotion,
  type ViewportFollowData,
  type ViewportFollowJoin,
  type ViewportFollowMotion,
} from "./viewportFollow";
import type { ViewportLayout } from "./viewportMath";
import { createViewportGroup, stepViewportGroup } from "./viewportGroup";
import { identity4 } from "../../utils/transform";

// A base of x in [0, 100] across the whole plot: 0.01 of the plot per unit,
// and the anchor (100) at the plot's right edge.
const BASE: ViewportFollowData = {
  newest: 100,
  target: 100,
  anchor: 100,
  perX: 0.01,
  anchorAt: 1,
};
const at = (newest: number, delay = 0): ViewportFollowData => ({
  ...BASE,
  newest,
  target: newest - delay,
});
const MOTION: ViewportFollowMotion = {
  right: 100,
  newest: 100,
  step: 0,
  gap: 0,
  since: -1,
  fresh: false,
};
/** What stepFollowMotion takes and returns. */
type FollowState = {
  motion: ViewportFollowMotion;
  join: ViewportFollowJoin | null;
};

describe("followWindowX and followRight", () => {
  it("draw the right edge where the base draws the anchor", () => {
    expect(followWindowX(BASE, 100, 1)).toEqual([0, 1]);
    expect(followWindowX(BASE, 110, 1)).toEqual([0.1, 1.1]);
    // Zoomed in to half the span, the right edge stays put.
    expect(followWindowX(BASE, 100, 0.5)).toEqual([0.5, 1]);
    // With padding, the anchor is drawn at 0.9 of the plot.
    expect(followWindowX({ ...BASE, anchorAt: 0.9 }, 100, 0.5)).toEqual([
      0.45, 0.95,
    ]);
  });

  it("are inverses", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: 0.05, max: 4, noNaN: true }),
        fc.double({ min: 1e-4, max: 10, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (right, width, perX, anchorAt) => {
          const data = { ...BASE, perX, anchorAt };
          const back = followRight(data, followWindowX(data, right, width));
          expect(back).toBeCloseTo(right, 6);
        },
      ),
    );
  });
});

/**
 * A stream of one unit every `gap` ms (late by `late(i)` ms), run in frames
 * of `frame` ms. Returns the right edge after each frame and the newest x.
 */
const runStream = ({
  gap,
  frame,
  ms,
  delay = 0,
  late = () => 0,
}: {
  gap: number;
  frame: number;
  ms: number;
  delay?: number;
  late?: (i: number) => number;
}) => {
  let motion = MOTION;
  let data = at(100, delay);
  let next = 1;
  const frames: { right: number; newest: number }[] = [];
  for (let t = frame; t <= ms; t += frame) {
    while (next * gap + late(next) <= t) {
      data = at(100 + next, delay);
      motion = followArrival(motion, data);
      next++;
    }
    motion = stepFollowMotion(motion, null, data, frame, 1).motion;
    frames.push({ right: motion.right, newest: data.newest });
  }
  return frames;
};

const steps = (frames: { right: number }[]) =>
  frames.slice(1).map((each, i) => each.right - frames[i]!.right);

describe("stepFollowMotion", () => {
  it("stands still until the rate is measured", () => {
    const { motion } = stepFollowMotion(MOTION, null, at(100), 16, 1);
    expect(motion.right).toBe(100);
  });

  it("moves on every frame at the data rate once measured", () => {
    // 10 samples a second, 60 frames a second, for 3 s.
    const frames = runStream({ gap: 100, frame: 16, ms: 3000 });
    const moved = steps(frames.slice(60));
    // One unit per 100 ms is 0.16 units per 16 ms frame.
    for (const step of moved) {
      expect(step).toBeGreaterThan(0.1);
      expect(step).toBeLessThan(0.24);
    }
  });

  it("never passes the newest x, and never moves back", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 30, max: 600 }),
        fc.integer({ min: 8, max: 40 }),
        fc.array(fc.integer({ min: 0, max: 400 }), {
          minLength: 1,
          maxLength: 20,
        }),
        fc.integer({ min: 0, max: 3 }),
        (gap, frame, lateness, delay) => {
          const frames = runStream({
            gap,
            frame,
            ms: 4000,
            delay,
            late: (i) => lateness[i % lateness.length]!,
          });
          for (const { right, newest } of frames) {
            expect(right).toBeLessThanOrEqual(newest);
          }
          for (const step of steps(frames)) {
            expect(step).toBeGreaterThanOrEqual(0);
          }
        },
      ),
    );
  });

  it("keeps moving through a late sample when the delay covers it", () => {
    // Every fifth sample is 60 ms late; a delay of one sample covers it.
    const frames = runStream({
      gap: 100,
      frame: 16,
      ms: 4000,
      delay: 1,
      late: (i) => (i % 5 === 0 ? 60 : 0),
    });
    for (const step of steps(frames.slice(60))) {
      expect(step).toBeGreaterThan(0);
    }
  });

  it("eases a join onto the place a step behind the target", () => {
    const motion = { ...MOTION, right: 40, newest: 100, step: 1, gap: 100 };
    const join = { from: 40, fromWidth: 1, toWidth: 1, t: 0, duration: 300 };
    let state: FollowState = { motion, join };
    const rights: number[] = [];
    while (state.join !== null) {
      state = stepFollowMotion(state.motion, state.join, at(100), 16, 1);
      rights.push(state.motion.right);
    }
    // 300 ms in 16 ms frames; it ends a step (1) behind the target (100).
    expect(rights).toHaveLength(19);
    expect(rights.at(-1)).toBe(99);
    for (let i = 1; i < rights.length; i++) {
      expect(rights[i]!).toBeGreaterThanOrEqual(rights[i - 1]!);
    }
  });
});

describe("stepFollowMotion after a jump in the data", () => {
  // Measured at 10 samples a second; the edge a step behind the newest x.
  const live = { ...MOTION, right: 99, newest: 100, step: 1, gap: 100 };
  // The frames until a join that the jump starts is over.
  const run = (motion: ViewportFollowMotion, data: ViewportFollowData) => {
    let state: FollowState = { motion, join: null };
    const rights: number[] = [];
    do {
      state = stepFollowMotion(state.motion, state.join, data, 16, 1);
      rights.push(state.motion.right);
    } while (state.join !== null && rights.length < 100);
    return rights;
  };

  it("catches up within a join when the data jumps ahead", () => {
    // A 30 s gap: 300 samples arrive at once, far past a quarter of the
    // window (100 wide).
    const data = at(400);
    const rights = run(followArrival({ ...live, since: 30_000 }, data), data);
    // 300 ms in 16 ms frames, onto a step (1) behind the newest x.
    expect(rights).toHaveLength(19);
    expect(rights.at(-1)).toBe(399);
    expect(rights.every((right) => right <= 400)).toBe(true);
  });

  it("eases back when the newest x goes back past the edge", () => {
    const data = at(50);
    const rights = run(followArrival({ ...live, since: 50 }, data), data);
    expect(rights).toHaveLength(19);
    expect(rights.at(-1)).toBe(49);
    for (let i = 1; i < rights.length; i++) {
      expect(rights[i]!).toBeLessThanOrEqual(rights[i - 1]!);
      expect(rights[i]!).toBeGreaterThanOrEqual(49);
    }
  });
});

describe("followArrival", () => {
  it("measures the step and the gap between arrivals", () => {
    const first = followArrival({ ...MOTION, since: 0 }, at(100));
    const ran = { ...first, since: 100 };
    const second = followArrival(ran, at(101));
    expect(second.step).toBe(1);
    expect(second.gap).toBe(100);
    expect(second.since).toBe(0);
    const third = followArrival({ ...second, since: 60 }, at(103));
    // A quarter of the way to each new measurement.
    expect(third.step).toBe(1.25);
    expect(third.gap).toBe(90);
  });

  it("counts the samples that arrive in the same frame", () => {
    const measured = { ...MOTION, step: 1, gap: 16, since: 16 };
    const first = followArrival(measured, at(101));
    // A second commit before the next frame, then one a frame later.
    const second = followArrival(first, at(102));
    const third = followArrival({ ...second, since: 16 }, at(104));
    // 3 units in one frame's gap, a quarter of the way from 1.
    expect(third.step).toBe(1.5);
    expect(third.gap).toBe(16);
  });

  it("takes a slower rate after one stall", () => {
    // 10 samples a second, then 1 a second.
    const measured = { ...MOTION, step: 1, gap: 100, since: 1000 };
    const stalled = followArrival(measured, at(101));
    const slower = followArrival({ ...stalled, since: 1000 }, at(102));
    expect(slower.step).toBe(1);
    expect(slower.gap).toBe(1000);
  });

  it("measures nothing for x that goes back, or after a stall", () => {
    const measured = { ...MOTION, step: 1, gap: 100, since: 50 };
    const back = followArrival(measured, at(90));
    expect(back.gap).toBe(100);
    expect(back.newest).toBe(90);
    // Five gaps late: a stall, not a slower stream.
    const stall = followArrival({ ...measured, since: 500 }, at(101));
    expect(stall.gap).toBe(100);
    expect(stall.step).toBe(1);
  });
});

const PLOT: ViewportLayout = { left: 0, top: 0, width: 400, height: 300 };
const reduce = (model: ViewportModel, ...events: ViewportEvent[]) =>
  events.reduce(reduceChartViewport, model);
const data = (newest: number, delay = 0): ViewportEvent => ({
  type: "FOLLOW_DATA",
  ...at(newest, delay),
});
const frame = (dt = 16): ViewportEvent => ({ type: "SETTLE_FRAME", dt });
/** Following with data arriving one unit per 100 ms for `ms` ms. */
const following = (ms: number) => {
  let model = reduce(createViewportModel(PLOT), { type: "FOLLOW", on: true });
  model = reduce(model, data(100));
  for (let t = 16; t <= ms; t += 16) {
    if (Math.floor(t / 100) !== Math.floor((t - 16) / 100)) {
      model = reduce(model, data(100 + Math.floor(t / 100)));
    }
    model = reduce(model, frame());
  }
  return model;
};

describe("follow mode in the reducer", () => {
  it("starts on its first data without moving the view", () => {
    const on = reduce(createViewportModel(PLOT), { type: "FOLLOW", on: true });
    const started = reduce(on, data(100));
    expect(started.phase).toBe("settling");
    expect(started.settle?.kind).toBe("follow");
    expect(started.window).toBe(on.window);
  });

  it("moves the window on its frames, never on data", () => {
    const model = following(1000);
    expect(model.window.x[0]).toBeGreaterThan(0);
    const later = reduce(model, data(120));
    expect(later.window).toBe(model.window);
  });

  it("moves the window on every frame under pan bounds that end at the data", () => {
    // Right padding: the anchor sits at 0.9 of the plot. "data" bounds end
    // at the newest point (or the plot's edge), left of where the edge's
    // window ends; each commit moves them on.
    const padded = (newest: number): ViewportEvent => ({
      type: "FOLLOW_DATA",
      ...at(newest),
      anchorAt: 0.9,
    });
    let model = reduce(createViewportModel(PLOT), { type: "FOLLOW", on: true });
    model = reduce(model, padded(100));
    const rights: number[] = [];
    for (let t = 16; t <= 2000; t += 16) {
      if (Math.floor(t / 100) !== Math.floor((t - 16) / 100)) {
        const newest = 100 + Math.floor(t / 100);
        model = reduce(model, padded(newest), {
          type: "CONSTRAINTS",
          x: {
            bounds: [-1, Math.max(1, 0.9 + (newest - 100) * 0.01)],
            minSpan: 0,
            maxSpan: 9,
          },
          y: { bounds: null, minSpan: 0, maxSpan: Infinity },
        });
      }
      model = reduce(model, frame());
      rights.push(model.window.x[1]);
    }
    const moves = rights.slice(60).map((right, i) => right - rights[59 + i]!);
    for (const move of moves) expect(move).toBeGreaterThan(0);
  });

  it("pauses for a pan or a pinch, not for a finger that lands", () => {
    const model = following(1000);
    const touched = reduce(model, { type: "INTERRUPT" });
    expect(touched).toBe(model);
    const panned = reduce(model, { type: "PAN_START" });
    expect(panned.follow?.on).toBe(false);
    expect(panned.phase).toBe("gesturing");
    const pinched = reduce(model, {
      type: "PINCH_START",
      focalX: 100,
      focalY: 100,
    });
    expect(pinched.follow?.on).toBe(false);
  });

  it("pauses for a move from code with x and keeps following through one on y", () => {
    const model = following(1000);
    const onX = reduce(model, {
      type: "SET_WINDOW",
      window: { x: [0, 1] },
    });
    expect(onX.follow?.on).toBe(false);
    const onY = reduce(model, {
      type: "SET_WINDOW",
      window: { y: [0.2, 0.6] },
      duration: 100,
    });
    expect(onY.follow?.on).toBe(true);
    expect(onY.settle?.kind).toBe("follow");
    let eased = onY;
    for (let i = 0; i < 8; i++) eased = reduce(eased, frame());
    expect(eased.window.y).toEqual([0.2, 0.6]);
    expect(eased.window.x[0]).toBeGreaterThan(onY.window.x[0]);
  });

  it("pauses for an external write to the matrix", () => {
    const model = following(1000);
    const written = reduce(model, {
      type: "SET_MATRIX",
      kx: 1,
      ky: 1,
      tx: -40,
      ty: 0,
    });
    expect(written.follow?.on).toBe(false);
    expect(written.settle?.kind).toBe("adopt");
  });

  it("stops with a quiet frame, and refuses to start under a finger", () => {
    const model = following(1000);
    const stopped = reduce(model, { type: "FOLLOW", on: false });
    expect(stopped.phase).toBe("settling");
    expect(stopped.window).toBe(model.window);
    expect(reduce(stopped, frame()).phase).toBe("idle");
    const held = reduce(stopped, frame(), { type: "PAN_START" });
    expect(reduce(held, { type: "FOLLOW", on: true })).toBe(held);
  });

  it("follows data that arrives in the last frame after its source is lost", () => {
    const lost = reduce(following(1000), { type: "FOLLOW_SOURCE_LOST" });
    expect(lost.follow?.data).toBeNull();
    let again = reduce(lost, data(120));
    expect(again.settle?.kind).toBe("follow");
    for (let i = 0; i < 25; i++) again = reduce(again, frame());
    expect(again.window.x[1]).toBeGreaterThan(lost.window.x[1]);
  });

  it("goes back to the live edge at the base width on a reset", () => {
    const model = following(1000);
    const panned = reduce(
      model,
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 200, dy: 0, dims: { x: true, y: false } },
      { type: "PAN_END", vx: 0, vy: 0 },
    );
    const behind = panned.window.x[1];
    let reset = reduce(panned, { type: "RESET", duration: 300 });
    expect(reset.follow?.on).toBe(true);
    for (let i = 0; i < 25; i++) reset = reduce(reset, frame());
    expect(reset.settle).toEqual({ kind: "follow", join: null, y: null });
    expect(reset.window.x[1]).toBeGreaterThan(behind);
    expect(reset.window.x[1] - reset.window.x[0]).toBeCloseTo(1, 10);
  });

  it("goes to the live edge at once on a reset under a finger", () => {
    const model = following(1000);
    const panning = reduce(
      model,
      { type: "PAN_START" },
      { type: "PAN_CHANGE", dx: 200, dy: 0, dims: { x: true, y: false } },
    );
    const reset = reduce(panning, { type: "RESET", duration: 300 });
    expect(reset.follow?.on).toBe(true);
    // Where the edge runs: a measured step (1) behind the newest x (109),
    // at 0.01 of the plot per unit past the anchor (100) at the plot's edge.
    expect(reset.follow?.data?.newest).toBe(109);
    expect(reset.window.x[0]).toBeCloseTo(0.08, 10);
    expect(reset.window.x[1]).toBeCloseTo(1.08, 10);
    expect(reset.window.y).toEqual([0, 1]);
  });
});

describe("follow mode in a viewport group", () => {
  const layout = PLOT;
  const constraints = {
    x: { bounds: null, minSpan: 0, maxSpan: Infinity },
    y: { bounds: null, minSpan: 0, maxSpan: Infinity },
  };
  const step = (
    group: ReturnType<typeof createViewportGroup>,
    id: string,
    event: ViewportEvent | null,
    following?: boolean,
  ) =>
    stepViewportGroup(
      { group, id, layout, constraints, matrix: identity4, following },
      event,
    );

  it("takes follow data from the reference chart only", () => {
    let group = createViewportGroup();
    group = step(group, "a", { type: "MOUNT" }, true).group;
    group = step(group, "b", { type: "MOUNT" }, true).group;
    group = step(group, "a", null, true).group;
    group = step(group, "a", data(100), true).group;
    const fromB = step(group, "b", data(500), true);
    expect(fromB.group.model.follow?.data?.newest).toBe(100);
  });

  it("takes follow data from another chart while the reference sends none", () => {
    // A horizontal or empty first chart sends no follow data.
    let group = createViewportGroup();
    group = step(group, "a", { type: "MOUNT" }, true).group;
    group = step(group, "b", { type: "MOUNT" }, true).group;
    group = step(group, "b", data(500), true).group;
    expect(group.model.follow?.data?.newest).toBe(500);
    group = step(group, "b", data(501), true).group;
    expect(group.model.follow?.data?.newest).toBe(501);
    // A third chart does not take over from it.
    group = step(group, "c", { type: "MOUNT" }, true).group;
    group = step(group, "c", data(900), true).group;
    expect(group.model.follow?.data?.newest).toBe(501);
  });

  it("answers a request to follow, and writes a pause back", () => {
    const mounted = step(createViewportGroup(), "a", { type: "MOUNT" }, true);
    expect(mounted.following).toBe(true);
    const asked = step(mounted.group, "a", data(100), true);
    expect(asked.following).toBeUndefined();
    expect(asked.group.model.settle?.kind).toBe("follow");
    const panned = step(asked.group, "a", { type: "PAN_START" }, true);
    expect(panned.following).toBe(false);
    // A resume under the finger is refused, and the refusal written back.
    const refused = step(panned.group, "a", null, true);
    expect(refused.following).toBe(false);
  });
});

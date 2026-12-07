import { describe, expect, it } from "vitest";
import {
  createPressModel,
  PRESS_OUTPUT_APPLY,
  PRESS_OUTPUT_FREE,
  PRESS_OUTPUT_NONE,
  PRESS_OUTPUT_RESET,
  type PressEvent,
  type PressModel,
  reduceChartPress,
} from "./reduceChartPress";

const N = PRESS_OUTPUT_NONE;
const A = PRESS_OUTPUT_APPLY;
const F = PRESS_OUTPUT_FREE;
const R = PRESS_OUTPUT_RESET;

const down = (id: number, x = 130, y = 50): PressEvent => ({
  type: "DOWN",
  id,
  x,
  y,
});
const move = (id: number, x = 230, y = 50): PressEvent => ({
  type: "MOVE",
  id,
  x,
  y,
});
const up = (id: number): PressEvent => ({ type: "UP", id });
const ACTIVATE: PressEvent = { type: "ACTIVATE" };
const END: PressEvent = { type: "END" };
const FINALIZE: PressEvent = { type: "FINALIZE", cancelled: false };
const CANCEL: PressEvent = { type: "FINALIZE", cancelled: true };
const data = (version: number): PressEvent => ({
  type: "DATA_CHANGED",
  version,
});
const LAYOUT: PressEvent = { type: "LAYOUT_CHANGED" };
const TRANSFORM: PressEvent = { type: "TRANSFORM_CHANGED" };
const UNMOUNT: PressEvent = { type: "UNMOUNT" };
const states = (n: number): PressEvent => ({ type: "STATES_CHANGED", n });

const reduceAll = (model: PressModel, events: PressEvent[]) =>
  events.reduce((current, event) => reduceChartPress(current, event), model);

const idle = (n = 1) => createPressModel(n);
const pending = (n = 1, ids = [1]) =>
  reduceAll(
    idle(n),
    ids.map((id) => down(id)),
  );
const scrubbing = (n = 1, ids = [1]) => reduceAll(pending(n, ids), [ACTIVATE]);

describe("reduceChartPress", () => {
  describe("from idle", () => {
    it("DOWN: becomes pending with the finger, if there is room", () => {
      const next = reduceChartPress(idle(), down(1));
      expect(next.phase).toBe("pending");
      expect(next.pending).toEqual([{ id: 1, p: { x: 130, y: 50 } }]);
      expect(next.out).toEqual([N]);
    });

    it("DOWN: ignored without capacity", () => {
      const next = reduceChartPress(createPressModel(0), down(1));
      expect(next.phase).toBe("idle");
      expect(next.pending).toEqual([]);
    });

    it.each([
      ["ACTIVATE", ACTIVATE],
      ["MOVE", move(1)],
      ["UP", up(1)],
      ["END", END],
      ["FINALIZE", FINALIZE],
      ["LAYOUT_CHANGED", LAYOUT],
      ["TRANSFORM_CHANGED", TRANSFORM],
      ["UNMOUNT", UNMOUNT],
    ])("%s: no change", (_, event) => {
      const model = idle(2);
      const next = reduceChartPress(model, event);
      expect({ ...next, out: undefined }).toEqual({ ...model, out: undefined });
      expect(next.out).toEqual([N, N]);
    });

    it("DATA_CHANGED: records the version and resets every press state", () => {
      const next = reduceChartPress(idle(2), data(4));
      expect(next.phase).toBe("idle");
      expect(next.dataVersion).toBe(4);
      expect(next.out).toEqual([R, R]);
    });
  });

  describe("from pending", () => {
    it("DOWN: adds the finger if there is room, else ignores it", () => {
      const two = reduceChartPress(pending(2), down(2, 330));
      expect(two.pending.map((entry) => entry.id)).toEqual([1, 2]);

      const full = reduceChartPress(pending(1), down(2, 330));
      expect(full.pending.map((entry) => entry.id)).toEqual([1]);
    });

    it("DOWN: ignores a touch id already pending", () => {
      const next = reduceChartPress(pending(2), down(1, 330));
      expect(next.pending).toEqual([{ id: 1, p: { x: 130, y: 50 } }]);
    });

    it("MOVE: updates that finger's point with no outputs", () => {
      const next = reduceChartPress(pending(2, [1, 2]), move(2, 10, 20));
      expect(next.pending).toEqual([
        { id: 1, p: { x: 130, y: 50 } },
        { id: 2, p: { x: 10, y: 20 } },
      ]);
      expect(next.out).toEqual([N, N]);
    });

    // These three come from the old chartPressBootstrap tests.
    it("UP: removes a finger released before activation", () => {
      const next = reduceChartPress(pending(2, [1, 2]), up(1));
      expect(next.phase).toBe("pending");
      expect(next.pending.map((entry) => entry.id)).toEqual([2]);
    });

    it("UP: the last pending finger returns to idle (#656)", () => {
      const next = reduceAll(pending(2, [1, 2]), [up(1), up(2)]);
      expect(next.phase).toBe("idle");
      expect(next.pending).toEqual([]);
      expect(reduceChartPress(next, ACTIVATE).phase).toBe("idle");
    });

    it("UP: keeps pending fingers when the released id is unknown", () => {
      const next = reduceChartPress(pending(1), up(9));
      expect(next.pending.map((entry) => entry.id)).toEqual([1]);
    });

    it("ACTIVATE: gives each pending finger the lowest free slot, in DOWN order", () => {
      const next = reduceChartPress(
        reduceAll(pending(3, [7, 3]), [move(7, 1, 2)]),
        ACTIVATE,
      );
      expect(next.phase).toBe("scrubbing");
      expect(next.pending).toEqual([]);
      expect(next.slots).toEqual([7, 3, null]);
      expect(next.lastPointer).toEqual([
        { x: 1, y: 2 },
        { x: 130, y: 50 },
        null,
      ]);
      expect(next.out).toEqual([A, A, N]);
    });

    it.each([
      ["END", END],
      ["FINALIZE", CANCEL],
    ])("%s: drops pending fingers and returns to idle", (_, event) => {
      const next = reduceChartPress(pending(2, [1, 2]), event);
      expect(next.phase).toBe("idle");
      expect(next.pending).toEqual([]);
      expect(next.out).toEqual([N, N]);
    });

    it("DATA_CHANGED: resets press states and keeps the fingers", () => {
      const next = reduceChartPress(pending(2), data(2));
      expect(next.phase).toBe("pending");
      expect(next.pending.map((entry) => entry.id)).toEqual([1]);
      expect(next.dataVersion).toBe(2);
      expect(next.out).toEqual([R, R]);
    });

    it.each([
      ["LAYOUT_CHANGED", LAYOUT],
      ["TRANSFORM_CHANGED", TRANSFORM],
    ])("%s: no change", (_, event) => {
      const model = pending(2);
      expect({ ...reduceChartPress(model, event), out: [] }).toEqual({
        ...model,
        out: [],
      });
    });

    it.each([
      ["UNMOUNT", UNMOUNT],
      ["STATES_CHANGED", states(2)],
    ])("%s: drops pending fingers and returns to idle", (_, event) => {
      const next = reduceChartPress(pending(2, [1, 2]), event);
      expect(next.phase).toBe("idle");
      expect(next.pending).toEqual([]);
    });
  });

  describe("from scrubbing", () => {
    it("DOWN: takes the lowest free slot and applies it", () => {
      const next = reduceChartPress(scrubbing(3, [1]), down(2, 330));
      expect(next.slots).toEqual([1, 2, null]);
      expect(next.lastPointer[1]).toEqual({ x: 330, y: 50 });
      expect(next.out).toEqual([N, A, N]);
    });

    it("DOWN: ignored when every slot is taken, or when the id holds one", () => {
      expect(reduceChartPress(scrubbing(1), down(2)).slots).toEqual([1]);
      expect(reduceChartPress(scrubbing(2), down(1, 0)).slots).toEqual([
        1,
        null,
      ]);
    });

    it("MOVE: updates and applies the finger's slot; other ids are ignored", () => {
      const next = reduceChartPress(scrubbing(2, [1, 2]), move(2, 5, 6));
      expect(next.lastPointer[1]).toEqual({ x: 5, y: 6 });
      expect(next.out).toEqual([N, A]);

      const stray = reduceChartPress(scrubbing(2, [1, 2]), move(3));
      expect(stray.out).toEqual([N, N]);
    });

    it("UP: frees the finger's slot, staying active while others remain", () => {
      const next = reduceChartPress(scrubbing(2, [1, 2]), up(1));
      expect(next.phase).toBe("scrubbing");
      expect(next.slots).toEqual([null, 2]);
      expect(next.lastPointer[0]).toBeNull();
      expect(next.out).toEqual([F, N]);
    });

    it("UP: the last finger returns to idle", () => {
      const next = reduceChartPress(scrubbing(), up(1));
      expect(next.phase).toBe("idle");
      expect(next.out).toEqual([F]);
    });

    it("UP: an id without a slot is ignored", () => {
      expect(reduceChartPress(scrubbing(), up(4)).slots).toEqual([1]);
    });

    it("ACTIVATE: no change", () => {
      const next = reduceChartPress(scrubbing(), ACTIVATE);
      expect(next.slots).toEqual([1]);
      expect(next.out).toEqual([N]);
    });

    it.each([
      ["END", END],
      ["FINALIZE", FINALIZE],
      ["FINALIZE (cancelled)", CANCEL],
      ["UNMOUNT", UNMOUNT],
    ])("%s: frees every live slot and returns to idle", (_, event) => {
      const next = reduceChartPress(scrubbing(3, [1, 2]), event);
      expect(next.phase).toBe("idle");
      expect(next.slots).toEqual([null, null, null]);
      expect(next.lastPointer).toEqual([null, null, null]);
      expect(next.out).toEqual([F, F, N]);
    });

    it("DATA_CHANGED: re-applies live slots and resets the others", () => {
      const next = reduceChartPress(scrubbing(2, [1]), data(3));
      expect(next.phase).toBe("scrubbing");
      expect(next.slots).toEqual([1, null]);
      expect(next.dataVersion).toBe(3);
      expect(next.out).toEqual([A, R]);
    });

    it.each([
      ["LAYOUT_CHANGED", LAYOUT],
      ["TRANSFORM_CHANGED", TRANSFORM],
    ])("%s: re-applies live slots", (_, event) => {
      const next = reduceChartPress(scrubbing(2, [1]), event);
      expect(next.slots).toEqual([1, null]);
      expect(next.out).toEqual([A, N]);
    });
  });

  describe("STATES_CHANGED from any phase", () => {
    it.each([
      ["idle", idle(2)],
      ["pending", pending(2)],
      ["scrubbing", scrubbing(2, [1, 2])],
    ])(
      "%s: frees live slots on the previous states and resizes",
      (_, model) => {
        const next = reduceChartPress(model, states(3));
        expect(next.phase).toBe("idle");
        expect(next.pending).toEqual([]);
        expect(next.slots).toEqual([null, null, null]);
        expect(next.lastPointer).toEqual([null, null, null]);
        expect(next.out).toEqual(
          model.slots.map((slot) => (slot === null ? N : F)),
        );
      },
    );

    it("keeps the data version", () => {
      const next = reduceAll(idle(1), [data(7), states(2)]);
      expect(next.dataVersion).toBe(7);
    });
  });

  it("never mutates the model it is given", () => {
    const model = scrubbing(2, [1, 2]);
    const frozen = JSON.stringify(model);
    for (const event of [
      down(3),
      move(1),
      up(1),
      ACTIVATE,
      END,
      CANCEL,
      data(2),
      LAYOUT,
      TRANSFORM,
      states(1),
      UNMOUNT,
    ]) {
      reduceChartPress(model, event);
    }
    expect(JSON.stringify(model)).toBe(frozen);
  });
});

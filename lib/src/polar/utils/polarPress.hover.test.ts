import { describe, expect, it } from "vitest";
import { fakeSharedValue as shared } from "../../../test/utils/fakeSharedValue";
import { computePieSlices } from "../../pie/utils/computePieSlices";
import {
  createPressModel,
  type PressEvent,
  reduceChartPress,
} from "../../shared/press/reduceChartPress";
import { createPolarHitLayer, type PolarHitLayer } from "./getPolarPressHit";
import { createPolarPressAdapter } from "./polarPressAdapter";
import {
  DEFAULT_POLAR_PRESS_OPTIONS,
  type PolarPressOptions,
} from "./polarPressSelection";
import { createPolarPressState } from "./polarPressState";

const center = { x: 200, y: 200 };

/** A pie of two equal slices, each worth `value`, drawn from `startAngle`. */
const pie = (
  order: number,
  value: number,
  startAngle: number,
  innerRadius = 0,
): PolarHitLayer =>
  createPolarHitLayer({
    order,
    slices: computePieSlices({
      data: [
        { value, label: "a" },
        { value, label: "b" },
      ],
      valueKey: "value",
      labelKey: "label",
      colorKey: "color",
      startAngle,
      circleSweepDegrees: 360,
      innerRadius,
      radius: 100,
      center,
    }),
    center,
    innerRadius,
    outerRadius: 100,
    startAngle,
    sweep: 360,
  });

const at = (degrees: number, distance: number) => ({
  x: center.x + distance * Math.cos((degrees * Math.PI) / 180),
  y: center.y + distance * Math.sin((degrees * Math.PI) / 180),
});

/** Run press events through the reducer and the chart's press adapter. */
const run = (layers: PolarHitLayer[], events: PressEvent[]) => {
  const adapter = createPolarPressAdapter({
    layers: shared(layers),
    pressKeys: shared<(number | string)[]>(["a", "b"]),
    pressOptions: shared<PolarPressOptions>({
      ...DEFAULT_POLAR_PRESS_OPTIONS,
      hover: true,
      tap: true,
    }),
  });
  const state = createPolarPressState(shared);
  let model = createPressModel(1);
  for (const event of events) {
    const ctx = adapter.getContext(undefined);
    model = reduceChartPress(model, event, adapter.getSelection(ctx));
    adapter.applyOutputs(model, ctx, [state]);
  }
  return state;
};

const hover = (point: { x: number; y: number }): PressEvent => ({
  type: "HOVER",
  ...point,
});
const tap = (point: { x: number; y: number }): PressEvent => ({
  type: "TAP",
  ...point,
});

describe("polar hover over stacked pies", () => {
  // The later pie, drawn on top, starts half a turn round: at 90° its
  // second slice covers the first slice of the pie below.
  const below = pie(0, 1, 0);
  const above = pie(1, 2, 180);

  it("shows the slice drawn on top, as a tap selects it", () => {
    const point = at(90, 80);
    const hovered = run([below, above], [hover(point)]);
    expect(hovered.isActive.value).toBe(true);
    expect(hovered.matchedIndex.value).toBe(1);
    expect(hovered.value.value).toBe(2);
    expect(hovered.angle.value).toBeCloseTo(90, 9);
    expect(hovered.radius.value).toBeCloseTo(80, 9);
    expect(hovered.centroid.x.value).toBeCloseTo(200, 9);
    expect(hovered.centroid.y.value).toBeCloseTo(250, 9);

    // A selection shows the slice on the first pie that draws it.
    const tapped = run([below, above], [tap(point)]);
    expect(tapped.isSelected.value).toBe(true);
    expect(tapped.matchedIndex.value).toBe(1);
  });

  it("keeps the datum when a click selects under a still pointer", () => {
    const point = at(90, 80);
    const state = run([below, above], [hover(point), tap(point)]);
    expect(state.isSelected.value).toBe(true);
    expect(state.matchedIndex.value).toBe(1);
    expect(state.value.value).toBe(2);
  });

  it("shows the pie below through the hole of a donut on top", () => {
    const donut = pie(1, 2, 180, 50);
    const inHole = run([below, donut], [hover(at(90, 20))]);
    expect(inHole.matchedIndex.value).toBe(0);
    expect(inHole.value.value).toBe(1);
    expect(inHole.radius.value).toBeCloseTo(20, 9);

    const onRing = run([below, donut], [hover(at(90, 80))]);
    expect(onRing.matchedIndex.value).toBe(1);
    expect(onRing.value.value).toBe(2);
  });

  it("ends the hover off every pie", () => {
    const state = run([below, above], [hover(at(90, 80)), hover(at(0, 150))]);
    expect(state.isActive.value).toBe(false);
  });
});

import React, { createRef } from "react";
import { scaleSqrt } from "d3-scale";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeMutable } from "react-native-reanimated";
import type {
  CartesianActionsHandle,
  CartesianChartRef,
  ChartScaleFactory,
  PointsArray,
  Scale,
} from "victory-native";
import {
  createPressState,
  createTransformState,
  factoryLineChart,
  horizontalFactoryStackedChart,
  horizontalLogStackedChart,
  secondaryFactoryChart,
  StateSettingTransformedChart,
  type MountedPressState,
  transformedChart,
} from "./fixtures/mountedCharts";
import { mountHeadless } from "./utils/mountHeadless";
import {
  __deferUI,
  __enableReactions,
  __flushReactions,
  __flushUI,
} from "./stubs/react-native-reanimated";
import { setTranslate } from "../../src/utils/transform";

// Mounted charts: effects run, so these cover what the chart publishes from
// effects (the press layout, onScaleChange).

describe("press on a horizontal log value axis", () => {
  // Segments end at 10, 100 and 1000 on a log x over [1, 1000]. A press at
  // the pixel of 50 is inside the second segment. The value axis inverts as
  // log (it read the axis as linear before, inverting the pixel to about 566
  // and reporting the third segment).
  it("reports the pressed segment", async () => {
    const pressRef = createRef<CartesianChartRef<MountedPressState>>();
    const scales: Scale[] = [];
    const chart = await mountHeadless(
      horizontalLogStackedChart({
        pressRef,
        onScaleChange: (xScale) => {
          scales.push(xScale);
        },
      }),
    );
    // No transform: onScaleChange reports the base x scale.
    const xScale = scales[scales.length - 1]!;
    const state = createPressState();

    pressRef.current!.actions.selectAt(state, xScale(50), 100);

    expect(state.matchedIndex.value).toBe(0);
    expect(state.yIndex.value).toBe(1);
    await chart.unmount();
  });
});

describe("an external write to the matrix at rest", () => {
  afterEach(() => __enableReactions(false));

  // A write too small to need new ticks reached React only at the next
  // gesture's end: the axes and onScaleChange lagged the matrix at rest.
  // The adopted write now settles, and the provider flushes when the phase
  // returns to idle (here at once: no frames in a headless render).
  it("reaches onScaleChange once the settle ends", async () => {
    __enableReactions(true);
    const domains: number[][] = [];
    const transformState = createTransformState();
    const chart = await mountHeadless(
      transformedChart({
        transformState,
        onScaleChange: (xScale) => {
          domains.push(xScale.domain());
        },
      }),
    );
    __flushReactions();
    await chart.flushEffects();
    const before = domains[domains.length - 1]!;

    const matrix = transformState.matrix.value;
    transformState.matrix.value = setTranslate(
      matrix,
      matrix[3] - 8,
      matrix[7],
    );
    __flushReactions();
    expect(transformState.phase.value).toBe("settling");
    await chart.flushEffects();
    __flushReactions();
    await chart.flushEffects();

    expect(transformState.phase.value).toBe("idle");
    const after = domains[domains.length - 1]!;
    expect(after[0]).toBeGreaterThan(before[0]!);
    expect(after[1]! - after[0]!).toBeCloseTo(before[1]! - before[0]!, 9);
    await chart.unmount();
  });
});

describe("a new zoom limit at rest", () => {
  afterEach(() => __enableReactions(false));

  // The limit zooms the view out by less than the axes' tick cadence needs,
  // and starts no settle: the move still reaches React.
  it("reaches onScaleChange when it moves the view", async () => {
    __enableReactions(true);
    const flush = async () => {
      __flushReactions();
      await chart.flushEffects();
      __flushReactions();
      await chart.flushEffects();
    };
    const domains: number[][] = [];
    const transformState = createTransformState();
    const onScaleChange = (xScale: Scale) => {
      domains.push(xScale.domain());
    };
    const chart = await mountHeadless(
      transformedChart({ transformState, onScaleChange }),
    );
    await flush();
    const span = (domain: number[]) => domain[1]! - domain[0]!;
    const before = span(domains[domains.length - 1]!);
    expect(transformState.matrix.value[0]).toBe(2);

    await chart.rerender(
      transformedChart({
        transformState,
        onScaleChange,
        transformConfig: { zoomLimits: { x: { max: 1.9 } } },
      }),
    );
    await flush();
    expect(transformState.phase.value).toBe("idle");
    expect(transformState.matrix.value[0]).toBeCloseTo(1.9, 9);
    expect(span(domains[domains.length - 1]!)).toBeCloseTo(
      (before * 2) / 1.9,
      9,
    );
    await chart.unmount();
  });
});

describe("setViewport and resetViewport", () => {
  afterEach(() => {
    __enableReactions(false);
    __deferUI(false);
  });
  const mount = async (
    transformState?: ReturnType<typeof createTransformState>,
    actionsRef?: ReturnType<typeof makeMutable<CartesianActionsHandle | null>>,
  ) => {
    __enableReactions(true);
    const domains: number[][] = [];
    const ref = createRef<CartesianChartRef>();
    const chart = await mountHeadless(
      React.cloneElement(
        transformedChart({
          transformState,
          actionsRef,
          onScaleChange: (xScale) => {
            domains.push(xScale.domain());
          },
        }),
        { ref },
      ),
    );
    __flushReactions();
    await chart.flushEffects();
    const flush = async () => {
      __flushReactions();
      await chart.flushEffects();
      __flushReactions();
      await chart.flushEffects();
    };
    return { chart, ref, domains, flush };
  };

  it("shows a window in data units and keeps an omitted axis", async () => {
    const transformState = createTransformState();
    const { chart, ref, domains, flush } = await mount(transformState);
    const y = transformState.window.value.y;

    ref.current!.actions.setViewport({ x: [1, 2] });
    __flushReactions();
    expect(transformState.phase.value).toBe("settling");
    await flush();

    expect(transformState.phase.value).toBe("idle");
    expect(transformState.window.value.y).toEqual(y);
    const domain = domains[domains.length - 1]!;
    expect(domain[0]).toBeCloseTo(1, 9);
    expect(domain[1]).toBeCloseTo(2, 9);
    await chart.unmount();
  });

  it("resets to the unzoomed chart, animated or not", async () => {
    const transformState = createTransformState();
    const { chart, ref, flush } = await mount(transformState);

    // Without frames, an animated reset ends on the next task at its target.
    ref.current!.actions.resetViewport({ animate: true });
    await flush();
    expect(transformState.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    expect(transformState.phase.value).toBe("idle");

    ref.current!.actions.setViewport({ x: [1, 2] });
    await flush();
    ref.current!.actions.resetViewport();
    await flush();
    expect(transformState.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    await chart.unmount();
  });

  it("runs the viewport step on the UI runtime when JS calls the actionsRef's worklets", async () => {
    const transformState = createTransformState();
    const actionsRef = makeMutable<CartesianActionsHandle | null>(null);
    const { chart, ref, flush } = await mount(transformState, actionsRef);
    ref.current!.actions.setViewport({ x: [1, 2] });
    await flush();
    const zoomed = transformState.window.value;
    expect(zoomed).not.toEqual({ x: [0, 1], y: [0, 1] });

    __deferUI(true);
    actionsRef.value!.resetViewport();
    await flush();
    // Nothing stepped on JS: the reset waits for the UI runtime.
    expect(transformState.window.value).toBe(zoomed);
    __flushUI();
    await flush();
    expect(transformState.window.value).toEqual({ x: [0, 1], y: [0, 1] });

    actionsRef.value!.setViewport({ x: [1, 2] });
    await flush();
    expect(transformState.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    __flushUI();
    await flush();
    expect(transformState.window.value.x).toEqual(zoomed.x);
    await chart.unmount();
  });

  it("warns and does nothing for a reversed window or no transformState", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const transformState = createTransformState();
    const first = await mount(transformState);
    await first.flush();
    const before = transformState.window.value;
    first.ref.current!.actions.setViewport({ x: [2, 1] });
    first.ref.current!.actions.setViewport({ y: [0, Number.NaN] });
    await first.flush();
    expect(transformState.window.value).toBe(before);
    await first.chart.unmount();

    const second = await mount();
    second.ref.current!.actions.resetViewport();
    second.ref.current!.actions.setViewport({ x: [1, 2] });
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((m) => m.includes("reversed"))).toHaveLength(1);
    expect(
      messages.filter((m) => m.includes("need a transformState")),
    ).toHaveLength(1);
    warn.mockRestore();
    await second.chart.unmount();
  });
});

describe("a hand-built transformState that is a new object on a render", () => {
  afterEach(() => {
    __enableReactions(false);
    vi.unstubAllGlobals();
  });

  // The viewport keys on the shared values, not on the object around them.
  // A new object used to unmount and mount the viewport, which stopped an
  // animated move where it was.
  it("keeps an animated move running", async () => {
    __enableReactions(true);
    let callbacks: ((timestamp: number) => void)[] = [];
    vi.stubGlobal(
      "requestAnimationFrame",
      (callback: (timestamp: number) => void) => callbacks.push(callback),
    );
    let now = 0;
    const frames = (count: number) => {
      for (let i = 0; i < count; i++) {
        const due = callbacks;
        callbacks = [];
        now += 16;
        due.forEach((callback) => callback(now));
        __flushReactions();
      }
    };
    const ref = createRef<CartesianChartRef>();
    const transformState = createTransformState();
    const element = (state: typeof transformState) =>
      React.cloneElement(transformedChart({ transformState: state }), { ref });
    const chart = await mountHeadless(element(transformState));
    __flushReactions();
    ref.current!.actions.setViewport({ x: [1, 2] });
    __flushReactions();
    frames(5);
    expect(transformState.phase.value).toBe("idle");
    expect(transformState.window.value).not.toEqual({ x: [0, 1], y: [0, 1] });

    ref.current!.actions.resetViewport({ animate: true });
    __flushReactions();
    frames(2);
    expect(transformState.phase.value).toBe("settling");

    await chart.rerender(element({ ...transformState }));
    __flushReactions();
    frames(100);

    expect(transformState.phase.value).toBe("idle");
    expect(transformState.window.value).toEqual({ x: [0, 1], y: [0, 1] });
    await chart.unmount();
  });
});

describe("transformConfig momentum and snap", () => {
  it("warns about options it ignores", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const chart = await mountHeadless(
      React.cloneElement(
        transformedChart({ transformState: createTransformState() }),
        {
          transformConfig: {
            pan: { dimensions: "x" },
            momentum: { deceleration: 2 },
            snap: { x: "category", y: 10 },
          },
        },
      ),
    );
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringContaining("transformConfig.momentum.deceleration"),
        expect.stringContaining('transformConfig.snap.x "category"'),
        expect.stringContaining("transformConfig.snap.y needs the pan on y"),
      ]),
    );
    warn.mockRestore();
    await chart.unmount();
  });
});

describe("onScaleChange under a transform", () => {
  const mountCounting = async (
    transformState?: ReturnType<typeof createTransformState>,
  ) => {
    const domains: number[][] = [];
    const stable = (xScale: Scale) => {
      domains.push(xScale.domain());
    };
    const chart = await mountHeadless(
      transformedChart({ transformState, onScaleChange: stable }),
    );
    return { chart, domains, stable };
  };

  it("reports the transformed scale once the transform is applied", async () => {
    const { chart, domains } = await mountCounting(createTransformState());

    // Mount with the identity, then the provider applies the matrix.
    expect(domains).toEqual([
      [0, 3],
      [0.2, 1.7],
    ]);
    await chart.unmount();
  });

  // The effect compares the rescaled domain and range by value with the
  // last ones it reported, so a re-render with unchanged props and
  // transform does not call again (it used to store the base scales and
  // compare them with the rescaled ones, calling on every run).
  it("does not call again on a re-render with unchanged props", async () => {
    const transformState = createTransformState();
    const { chart, domains, stable } = await mountCounting(transformState);
    const afterMount = domains.length;

    await chart.rerender(
      transformedChart({ transformState, onScaleChange: stable }),
    );
    await chart.rerender(
      transformedChart({
        transformState,
        onScaleChange: (xScale) => {
          domains.push(xScale.domain());
        },
      }),
    );
    expect(domains.length).toBe(afterMount);
    await chart.unmount();
  });

  it("settles with an inline callback that sets state", async () => {
    const log = { calls: 0, renders: 0 };
    const chart = await mountHeadless(
      React.createElement(StateSettingTransformedChart, {
        transformState: createTransformState(),
        log,
      }),
    );

    // Mount with the identity, then the transform: two calls, each one
    // re-render, and nothing after.
    expect(log.calls).toBe(2);
    expect(log.renders).toBe(3);
    await chart.unmount();
  });

  it("does not call again without a transform", async () => {
    const { chart, domains, stable } = await mountCounting();
    expect(domains).toEqual([[0, 3]]);

    await chart.rerender(transformedChart({ onScaleChange: stable }));
    await chart.rerender(
      transformedChart({
        onScaleChange: (xScale) => {
          domains.push(xScale.domain());
        },
      }),
    );
    expect(domains).toEqual([[0, 3]]);
    await chart.unmount();
  });
});

describe("render args", () => {
  // `points` is a lazy record (a Proxy); members of Object.prototype must still
  // read as on a plain object.
  it("points keeps Object.prototype members", async () => {
    let points: Record<string, PointsArray> | undefined;
    const chart = await mountHeadless(
      secondaryFactoryChart({
        secondaryScale: () => scaleSqrt(),
        onRender: (arg) => {
          points = arg.points;
        },
      }),
    );

    expect(String(points)).toBe("[object Object]");
    expect(typeof points!.hasOwnProperty).toBe("function");
    expect(points!.valueOf()).toBe(points);
    await chart.unmount();
  });
});

describe("custom scale factories, mounted", () => {
  // Pixel of the middle point as a fraction of the way from the first to
  // the last: 0.5 for z = 25 of [0, 100] on sqrt, 0.25 on linear.
  const middleFraction = (points: PointsArray) => {
    const [a, b, c] = points.map((point) => point.y);
    return (b! - a!) / (c! - a!);
  };

  it("draws a secondary factory axis next to a linear primary", async () => {
    const fractions: Record<string, number> = {};
    const chart = await mountHeadless(
      secondaryFactoryChart({
        secondaryScale: () => scaleSqrt(),
        onRender: ({ points }) => {
          fractions.y = middleFraction(points.y);
          fractions.z = middleFraction(points.z);
        },
      }),
    );

    expect(fractions.y).toBeCloseTo(0.5, 9);
    expect(fractions.z).toBeCloseTo(0.5, 9);
    await chart.unmount();

    const linear = await mountHeadless(
      secondaryFactoryChart({
        secondaryScale: () => scaleSqrt().exponent(1),
        onRender: ({ points }) => {
          fractions.z = middleFraction(points.z);
        },
      }),
    );
    expect(fractions.z).toBeCloseTo(0.25, 9);
    await linear.unmount();
  });

  it("presses through a horizontal value-axis factory", async () => {
    const pressRef = createRef<CartesianChartRef<MountedPressState>>();
    const scales: Scale[] = [];
    const chart = await mountHeadless(
      horizontalFactoryStackedChart({
        pressRef,
        scale: () => scaleSqrt(),
        onScaleChange: (xScale) => {
          scales.push(xScale);
        },
      }),
    );
    const xScale = scales[scales.length - 1]!;
    const state = createPressState();

    // sqrt over [0, 1000]: 50 is past a third of the axis, inside the
    // second segment (10..100); a linear read would report the first.
    expect(xScale(50)).toBeCloseTo(
      xScale(0) + (xScale(1000) - xScale(0)) * Math.sqrt(50 / 1000),
      9,
    );
    pressRef.current!.actions.selectAt(state, xScale(50), 100);
    expect(state.yIndex.value).toBe(1);
    pressRef.current!.actions.selectAt(state, xScale(500), 100);
    expect(state.yIndex.value).toBe(2);
    await chart.unmount();
  });

  it("reports factory-built scales to onScaleChange", async () => {
    const yScales: Scale[] = [];
    const chart = await mountHeadless(
      factoryLineChart({
        scale: () => scaleSqrt(),
        onScaleChange: (_xScale, yScale) => {
          yScales.push(yScale);
        },
      }),
    );
    const yScale = yScales[yScales.length - 1]!;

    expect(yScale.domain()).toEqual([100, 0]);
    expect(yScale(25)).toBeCloseTo((yScale(0) + yScale(100)) / 2, 9);
    await chart.unmount();
  });

  // A scale change that keeps the domain and range (a fixed domain.y) still
  // changes the outputs, so it reports again.
  it("reports a linear-to-sqrt toggle under a fixed domain", async () => {
    const yScales: Scale[] = [];
    const element = (scale: ChartScaleFactory | "linear") =>
      factoryLineChart({
        scale,
        domainY: [0, 100],
        onScaleChange: (_xScale, yScale) => {
          yScales.push(yScale);
        },
      });
    const sqrt = () => scaleSqrt();
    const chart = await mountHeadless(element("linear"));
    expect(yScales.length).toBe(1);

    await chart.rerender(element(sqrt));
    expect(yScales.length).toBe(2);
    expect(yScales[1]!(25)).toBeCloseTo(
      (yScales[1]!(0) + yScales[1]!(100)) / 2,
      9,
    );

    // Unchanged outputs (a new factory identity) do not report again.
    await chart.rerender(element(() => scaleSqrt()));
    expect(yScales.length).toBe(2);
    await chart.rerender(element("linear"));
    expect(yScales.length).toBe(3);
    await chart.unmount();
  });

  // A factory is called once per transform and nothing loops. An inline
  // factory is a new function on every render, so the transform runs on
  // every render; a stable one (with inline yKeys and axis props compared by
  // value) runs once.
  it("calls an inline factory once per render, and a stable one once", async () => {
    const count = async (inline: boolean) => {
      let calls = 0;
      let renders = 0;
      const stable: ChartScaleFactory = () => {
        calls += 1;
        return scaleSqrt();
      };
      const element = () =>
        factoryLineChart({
          scale: inline
            ? () => {
                calls += 1;
                return scaleSqrt();
              }
            : stable,
          onRender: () => {
            renders += 1;
          },
        });
      const chart = await mountHeadless(element());
      for (let i = 0; i < 3; i++) await chart.rerender(element());
      await chart.unmount();
      return { calls, renders };
    };
    const inline = await count(true);
    const stable = await count(false);

    // Mount and three re-renders: one transform each for the inline factory.
    expect(inline).toEqual({ calls: 4, renders: 4 });
    expect(stable).toEqual({ calls: 1, renders: 4 });
  });
});

import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  type CategoryYAxisElementProps,
  liveAxisTransform,
  makeYAxisProps,
} from "../../../test/utils/axisProps";
import { fakeFont } from "../../../test/utils/fakeFont";
import { CartesianAxisTransformContext } from "../contexts/CartesianAxisTransformContext";
import { makeScale } from "../utils/scales/makeScale";
import { CategoryYAxis } from "./CategoryYAxis";
import { YAxis } from "./YAxis";

type TickGroupProps = {
  position: number;
  visible?: {
    min: number;
    max: number;
    inclusive: boolean | { min: boolean; max: boolean };
  };
  children?: ReactNode;
};

// How far the live transform has moved every tick from where it was
// rendered, in canvas px along y. 0 is the identity matrix.
let shift = 0;

// Shows its children while the moved tick is inside `visible`, as
// AxisTickGroup's opacity does on the UI thread.
vi.mock("./AxisTickGroup", () => ({
  AxisTickGroup: ({ position, visible, children }: TickGroupProps) => {
    if (!visible) return children ?? null;
    const at = position + shift;
    const { min, max, inclusive } = visible;
    const minInclusive =
      typeof inclusive === "boolean" ? inclusive : inclusive.min;
    const maxInclusive =
      typeof inclusive === "boolean" ? inclusive : inclusive.max;
    const shown =
      (minInclusive ? at >= min : at > min) &&
      (maxInclusive ? at <= max : at < max);
    return shown ? children ?? null : null;
  },
  // These axes' labels are far apart, so no edge label collides.
  useCollidingEdgeTicks: () => ({ value: [] }),
}));
vi.mock("react-native", () => ({
  StyleSheet: { hairlineWidth: 1 },
}));
vi.mock("react-native-skia", () => ({
  rect: (x: number, y: number, width: number, height: number) => ({
    x,
    y,
    width,
    height,
  }),
  Group: ({ children }: { children?: unknown }) => children ?? null,
  Line: () => null,
  Text: ({ text }: { text: string }) => `[text:${text}]`,
  vec: (x: number, y: number) => ({ x, y }),
}));

const BOUNDS = { left: 40, right: 340, top: 30, bottom: 270 };
const LABEL_HEIGHT = 10;

const labelRenderer = {
  measure: () => ({ width: 20, height: LABEL_HEIGHT }),
  render: ({ text }: { text: string }) => `[label:${text}]`,
};

// Ticks 0 and 100 sit on the plot's bottom and top edges (the default niced
// domain with no padding), so their custom label boxes cross the edges.
const axisProps = makeYAxisProps({
  yScale: makeScale({ inputBounds: [100, 0], outputBounds: [30, 270] }),
  yTicksNormalized: [0, 50, 100],
  axisSide: "left",
  labelPosition: "outset",
  labelOffset: 4,
  labelColor: "black",
  lineWidth: 0,
  lineColor: "black",
  labelRenderer,
  chartBounds: BOUNDS,
  orientation: "vertical",
});

const categoryProps: CategoryYAxisElementProps = {
  ...axisProps,
  yScale: makeScale({ inputBounds: [0, 2], outputBounds: [30, 270] }),
  yTicksNormalized: [0, 1, 2],
  ix: ["a", "b", "c"],
};

const renderStatic = (axis: ReactElement) => renderToStaticMarkup(axis);

const renderLive = (axis: ReactElement) =>
  renderToStaticMarkup(
    createElement(
      CartesianAxisTransformContext.Provider,
      { value: liveAxisTransform() },
      axis,
    ),
  );

const shownLabels = (markup: string) =>
  [...markup.matchAll(/\[(?:label|text):([^\]]*)\]/g)].map(([, text]) => text);

const cases = [
  { name: "YAxis", element: () => createElement(YAxis, axisProps) },
  {
    name: "YAxis + enableRescaling",
    element: () =>
      createElement(YAxis, { ...axisProps, enableRescaling: true }),
  },
  {
    name: "CategoryYAxis",
    element: () => createElement(CategoryYAxis, categoryProps),
  },
];

describe("custom y label gating under a live transform", () => {
  beforeEach(() => {
    shift = 0;
  });

  // At rest a chart with a transform shows the custom labels the same chart
  // without one shows, including the labels on the plot edges.
  it.each(cases)("$name: at identity, matches the static chart", (c) => {
    const expected = shownLabels(renderStatic(c.element()));
    expect(expected).toHaveLength(3);
    expect(shownLabels(renderLive(c.element()))).toEqual(expected);
  });

  it.each(cases)(
    "$name: a label that did not fit hides once its tick leaves the plot",
    (c) => {
      // The bottom tick sits on the plot's bottom edge.
      const bottom = shownLabels(renderStatic(c.element()))[
        c.name === "CategoryYAxis" ? 2 : 0
      ];
      shift = 1;
      expect(shownLabels(renderLive(c.element()))).not.toContain(bottom);
      shift = 0;
      expect(shownLabels(renderLive(c.element()))).toContain(bottom);
    },
  );

  it.each(cases)("$name: a label that fit still hides at its fit edge", (c) => {
    // The middle tick is at 150; its box fits until the tick passes
    // bottom - height / 2 = 265.
    const middle = shownLabels(renderStatic(c.element()))[1];
    shift = 265 - 150;
    expect(shownLabels(renderLive(c.element()))).toContain(middle);
    shift = 266 - 150;
    expect(shownLabels(renderLive(c.element()))).not.toContain(middle);
  });
});

describe("built-in y label gating under a live transform", () => {
  beforeEach(() => {
    shift = 0;
  });

  const builtIn = [
    {
      name: "YAxis",
      element: () =>
        createElement(YAxis, {
          ...axisProps,
          labelRenderer: undefined,
          font: fakeFont,
        }),
    },
    {
      name: "YAxis + enableRescaling",
      element: () =>
        createElement(YAxis, {
          ...axisProps,
          labelRenderer: undefined,
          font: fakeFont,
          enableRescaling: true,
        }),
    },
    {
      name: "CategoryYAxis",
      element: () =>
        createElement(CategoryYAxis, {
          ...categoryProps,
          labelRenderer: undefined,
          font: fakeFont,
        }),
    },
  ];

  it.each(builtIn)("$name: at identity, matches the static chart", (c) => {
    const expected = shownLabels(renderStatic(c.element()));
    expect(expected.length).toBeGreaterThan(0);
    expect(shownLabels(renderLive(c.element()))).toEqual(expected);
  });

  it("CategoryYAxis: an edge label shows while its tick is inside the plot", () => {
    // Categories a and c sit on the plot's top and bottom edges.
    const element = () =>
      createElement(CategoryYAxis, {
        ...categoryProps,
        labelRenderer: undefined,
        font: fakeFont,
      });
    expect(shownLabels(renderLive(element()))).toEqual(["a", "b", "c"]);
    shift = 1;
    expect(shownLabels(renderLive(element()))).toEqual(["a", "b"]);
    shift = -1;
    expect(shownLabels(renderLive(element()))).toEqual(["b", "c"]);
  });
});

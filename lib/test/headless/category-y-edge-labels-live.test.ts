import React from "react";
import type { Matrix4 } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CategoryYAxis } from "../../src/cartesian/components/CategoryYAxis";
import { CartesianAxisTransformContext } from "../../src/cartesian/contexts/CartesianAxisTransformContext";
import { useCartesianAxisTransformValue } from "../../src/cartesian/hooks/useCartesianAxisTransformValue";
import { makeScale } from "../../src/cartesian/utils/scales/makeScale";
import { identity4, setTranslate } from "../../src/utils/transform";
import { fakeSharedValue } from "../utils/fakeSharedValue";
import {
  __flushDerived,
  __lagDerivedValues,
  __markSharedValues,
} from "./stubs/react-native-reanimated";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";
import { readBoxed } from "./utils/readBoxed";
import type { SceneNode } from "./utils/skiaInternals";
import { sceneNumber, sceneString, sceneTransform } from "./utils/sceneProps";

// The category y labels while the chart pans: a label on a plot edge stays
// inside the plot until its tick leaves it, and an edge label pushed onto
// its neighbour hides, on the UI thread, as the static chart draws them.

const PLOT = { left: 40, right: 340, top: 30, bottom: 270 };
const FONT_SIZE = 12;

type DrawnText = { text: string; y: number; shown: boolean };

/**
 * Each text's baseline through the y transforms of the groups above it,
 * and whether no group above it has opacity 0. Skia composes a group's
 * steps as acc × step, so the last step applies first.
 */
const drawnTexts = (
  node: SceneNode,
  at = { a: 1, b: 0 },
  shown = true,
): DrawnText[] => {
  const here = { ...at };
  for (const step of sceneTransform(readBoxed(node.props.transform))) {
    if (step.translateY !== undefined) here.b += here.a * step.translateY;
    if (step.scaleY !== undefined) here.a *= step.scaleY;
  }
  const visible = shown && readBoxed(node.props.opacity) !== 0;
  const out: DrawnText[] =
    node.type === "skText"
      ? [
          {
            text: sceneString(node.props.text),
            y: here.a * sceneNumber(node.props.y) + here.b,
            shown: visible,
          },
        ]
      : [];
  for (const child of node.children) {
    out.push(...drawnTexts(child, here, visible));
  }
  return out;
};

function AxisProvider({
  matrix,
  children,
}: React.PropsWithChildren<{ matrix: SharedValue<Matrix4> }>) {
  const value = useCartesianAxisTransformValue(matrix, {
    kx: 1,
    ky: 1,
    tx: 0,
    ty: 0,
  });
  return React.createElement(
    CartesianAxisTransformContext.Provider,
    { value },
    children,
  );
}

/** A category axis with every category labelled, first and last on the edges. */
const mountAxis = async (names: string[]) => {
  const matrix = fakeSharedValue(identity4);
  const axis = React.createElement(CategoryYAxis, {
    yScale: makeScale({
      inputBounds: [0, names.length - 1],
      outputBounds: [PLOT.top, PLOT.bottom],
    }),
    yTicksNormalized: names.map((_, index) => index),
    ix: names,
    axisSide: "left",
    labelPosition: "outset",
    labelOffset: 4,
    labelColor: "black",
    lineWidth: 0,
    lineColor: "black",
    font: loadTestFont(FONT_SIZE),
    chartBounds: PLOT,
  });
  const chart = await mountHeadless(
    React.createElement(AxisProvider, { matrix }, axis),
  );
  const panTo = (ty: number) => {
    matrix.value = setTranslate(identity4, 0, ty);
    // The stub runs mappers in the order they mounted, children first, so
    // a label's opacity reads the axis's edge ticks one frame late.
    // Reanimated runs them in dependency order, within one frame.
    __flushDerived();
    __flushDerived();
    const texts = drawnTexts(chart.scene());
    return {
      shown: texts.filter(({ shown }) => shown).map(({ text }) => text),
      baseline: (name: string) =>
        texts.find(({ text, shown }) => text === name && shown)?.y,
    };
  };
  return { panTo, unmount: chart.unmount };
};

// Skia 3 copies the plain objects of a node's props, so the scene only follows
// a shared value that is marked as one.
beforeEach(() => {
  __lagDerivedValues(true);
  __markSharedValues(true);
});
afterEach(() => {
  __lagDerivedValues(false);
  __markSharedValues(false);
});

describe("category y labels on the plot edges under a live pan", () => {
  // A one-line label is FONT_SIZE tall; its baseline sits 5/6 of the font
  // size below the top of its box.
  const baselineBelowTop = (FONT_SIZE * 5) / 6;

  it("keeps an edge label inside the plot while its tick is inside", async () => {
    const names = ["Ann", "Bob", "Cid", "Dee", "Eve"];
    const axis = await mountAxis(names);

    const rest = axis.panTo(0);
    expect(rest.shown).toEqual(names);
    expect(rest.baseline("Ann")).toBeCloseTo(PLOT.top + baselineBelowTop);
    expect(rest.baseline("Eve")).toBeCloseTo(
      PLOT.bottom - FONT_SIZE + baselineBelowTop,
    );

    const down = axis.panTo(3);
    expect(down.shown).toEqual(names.slice(0, -1));
    expect(down.baseline("Ann")).toBeCloseTo(PLOT.top + baselineBelowTop);

    const up = axis.panTo(-3);
    expect(up.shown).toEqual(names.slice(1));
    expect(up.baseline("Eve")).toBeCloseTo(
      PLOT.bottom - FONT_SIZE + baselineBelowTop,
    );

    // Far enough in, the label is centred on its tick again.
    const inside = axis.panTo(10);
    expect(inside.baseline("Ann")).toBeCloseTo(PLOT.top + 10 + FONT_SIZE / 3);
    await axis.unmount();
  });

  it("hides an edge label that the plot edge pushes onto its neighbour", async () => {
    // 17 categories 15 px apart: a label kept inside the plot at either end
    // would cover part of the next one.
    const names = Array.from({ length: 17 }, (_, i) => `Jpy${i}`);
    const axis = await mountAxis(names);

    expect(axis.panTo(0).shown).toEqual(names.slice(1, -1));
    // Moved 8 px down, the first label fits without being pushed.
    expect(axis.panTo(8).shown).toEqual(names.slice(0, -1));
    await axis.unmount();
  });
});

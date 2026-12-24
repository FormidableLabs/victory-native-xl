import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Group, Line, vec } from "react-native-skia";
import type { Matrix4 } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import { AxisTickGroup } from "../../src/cartesian/components/AxisTickGroup";
import { CartesianAxisTransformContext } from "../../src/cartesian/contexts/CartesianAxisTransformContext";
import { useCartesianAxisTransformValue } from "../../src/cartesian/hooks/useCartesianAxisTransformValue";
import type { AxisTransformSnapshot } from "../../src/cartesian/utils/axis/axisTransform";
import { identity4, setScale, setTranslate } from "../../src/utils/transform";
import {
  __flushDerived,
  __holdNewMappers,
  __lagDerivedValues,
  __markSharedValues,
  __startPendingMappers,
} from "./stubs/react-native-reanimated";
import { fakeSharedValue } from "../utils/fakeSharedValue";
import { mountHeadless } from "./utils/mountHeadless";
import type { SceneNode } from "./utils/skiaInternals";
import { readBoxed } from "./utils/readBoxed";
import { scenePoint, sceneTransform } from "./utils/sceneProps";

// Reanimated 4.5 keeps a derived value's old output after a render and starts
// the new mapper in a passive effect, while Skia draws the new children at
// once, as seen on device. A tick kept across a render with a new basis
// must still draw where the live matrix puts it.

/**
 * Each line's p1, through the transforms of the groups above it. Skia
 * composes a group's steps as acc × step, so the last step applies first.
 */
type Axis1D = { a: number; b: number };
const drawnLines = (
  node: SceneNode,
  at: { x: Axis1D; y: Axis1D } = { x: { a: 1, b: 0 }, y: { a: 1, b: 0 } },
) => {
  const out: { x: number; y: number }[] = [];
  const props = node.props ?? {};
  const here = { x: { ...at.x }, y: { ...at.y } };
  for (const step of sceneTransform(readBoxed(props.transform))) {
    if (step.translateX !== undefined) here.x.b += here.x.a * step.translateX;
    if (step.translateY !== undefined) here.y.b += here.y.a * step.translateY;
    if (step.scaleX !== undefined) here.x.a *= step.scaleX;
    if (step.scaleY !== undefined) here.y.a *= step.scaleY;
  }
  if (node.type === "skLine") {
    const p1 = scenePoint(props.p1);
    out.push({
      x: here.x.a * p1.x + here.x.b,
      y: here.y.a * p1.y + here.y.b,
    });
  }
  for (const child of node.children ?? []) out.push(...drawnLines(child, here));
  return out;
};

const near = (lines: { x: number; y: number }[]) =>
  lines.map(({ x, y }) => ({
    x: Math.round(x * 1e6) / 1e6,
    y: Math.round(y * 1e6) / 1e6,
  }));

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

/** The provider as the chart builds it, from the live matrix. */
function AxisProvider({
  matrix,
  generated,
  children,
}: React.PropsWithChildren<{
  matrix: SharedValue<Matrix4>;
  generated: AxisTransformSnapshot;
}>) {
  const value = useCartesianAxisTransformValue(matrix, generated);
  return React.createElement(
    CartesianAxisTransformContext.Provider,
    { value },
    children,
  );
}

// The live matrix: zoomed 2x on both axes and panned.
const LIVE = setTranslate(setScale(identity4, 2, 2), -50, -30);
const BEFORE: AxisTransformSnapshot = { kx: 1, ky: 1, tx: 0, ty: 0 };
const AFTER: AxisTransformSnapshot = { kx: 2, ky: 2, tx: -50, ty: -30 };
// One tick at base 100 on each axis; rendered where each basis puts it.
const BASE = 100;
const rendered = (axis: "x" | "y", g: AxisTransformSnapshot, base = BASE) =>
  axis === "x" ? g.kx * base + g.tx : g.ky * base + g.ty;
const LABEL_HALF = 10;
const clampStart = (at: number) => Math.min(Math.max(at - LABEL_HALF, 0), 280);

const ticks = (g: AxisTransformSnapshot, base = BASE) =>
  React.createElement(Group, null, ...tickNodes(g, base));

const tickNodes = (g: AxisTransformSnapshot, base: number) => {
  const x = rendered("x", g, base);
  const y = rendered("y", g, base);
  return [
    // A grid line on each axis, and an x label that clamps into the plot.
    React.createElement(
      AxisTickGroup,
      { key: `x-line-${base}`, axis: "x", position: x },
      React.createElement(Line, {
        p1: vec(x, 0),
        p2: vec(x, 10),
        color: "red",
      }),
    ),
    React.createElement(
      AxisTickGroup,
      { key: `y-line-${base}`, axis: "y", position: y },
      React.createElement(Line, {
        p1: vec(0, y),
        p2: vec(10, y),
        color: "red",
      }),
    ),
    React.createElement(
      AxisTickGroup,
      {
        key: `x-label-${base}`,
        axis: "x",
        position: x,
        clamp: { start: clampStart(x), offset: LABEL_HALF, min: 0, max: 280 },
        visible: { min: 0, max: 300, inclusive: true },
      },
      React.createElement(Line, {
        p1: vec(clampStart(x), 200),
        p2: vec(clampStart(x), 210),
        color: "red",
      }),
    ),
  ];
};

describe("axis ticks under Reanimated 4.5's derived value timing", () => {
  it("draws a kept tick at its live position before the new mapper runs", async () => {
    const matrix = fakeSharedValue(identity4);
    const chart = (g: AxisTransformSnapshot) =>
      React.createElement(AxisProvider, { matrix, generated: g }, ticks(g));
    const mounted = await mountHeadless(chart(BEFORE));
    // A pan and a zoom: the mappers follow the matrix on the UI thread.
    matrix.value = LIVE;
    __flushDerived();
    const live = { x: rendered("x", AFTER), y: rendered("y", AFTER) };
    const expected = [
      { x: live.x, y: 0 },
      { x: 0, y: live.y },
      { x: clampStart(live.x), y: 200 },
    ];
    expect(drawnLines(mounted.scene())).toEqual(expected);

    // The transform reaches React: the axes render in the new basis, the
    // matrix unchanged. Effects have run; no UI frame yet.
    await mounted.rerender(chart(AFTER));
    expect(drawnLines(mounted.scene())).toEqual(expected);
    __flushDerived();
    expect(drawnLines(mounted.scene())).toEqual(expected);
    await mounted.unmount();
  });

  it("draws a kept tick at its new position when a render moves it at rest", async () => {
    // Zoomed and at rest, so the render basis is the live matrix. A data,
    // domain or layout change moves the tick's base position from 100 to 120.
    const matrix = fakeSharedValue(LIVE);
    const chart = (base: number) =>
      React.createElement(
        AxisProvider,
        { matrix, generated: AFTER },
        ticks(AFTER, base),
      );
    const at = (base: number) => {
      const x = AFTER.kx * base + AFTER.tx;
      const y = AFTER.ky * base + AFTER.ty;
      return [
        { x, y: 0 },
        { x: 0, y },
        { x: Math.min(Math.max(x - LABEL_HALF, 0), 280), y: 200 },
      ];
    };
    const mounted = await mountHeadless(chart(BASE));
    __flushDerived();
    expect(drawnLines(mounted.scene())).toEqual(at(BASE));

    await mounted.rerender(chart(120));
    expect(drawnLines(mounted.scene())).toEqual(at(120));
    __flushDerived();
    expect(drawnLines(mounted.scene())).toEqual(at(120));
    await mounted.unmount();
  });

  it("draws a tick mounted mid-glide where the live matrix puts it before its mapper starts", async () => {
    // A glide at 2x: React renders a new tick set for the window at tx -50,
    // and the glide moves on to tx -80 before the new tick's mapper starts.
    const at = (tx: number) => setTranslate(setScale(identity4, 2, 2), tx, -30);
    const GENERATED: AxisTransformSnapshot = { kx: 2, ky: 2, tx: -50, ty: -30 };
    const matrix = fakeSharedValue(at(-50));
    const chart = (bases: number[]) =>
      React.createElement(
        AxisProvider,
        { matrix, generated: GENERATED },
        React.createElement(
          Group,
          null,
          ...bases.flatMap((base) => tickNodes(GENERATED, base)),
        ),
      );
    const mounted = await mountHeadless(chart([BASE]));
    __flushDerived();

    __holdNewMappers(true);
    await mounted.rerender(chart([BASE, 70]));
    matrix.value = at(-80);
    __flushDerived();
    // At tx -80 a base b is at 2b - 80 on x and 2b - 30 on y.
    const expected = (b: number) => {
      const x = 2 * b - 80;
      return [
        { x, y: 0 },
        { x: 0, y: 2 * b - 30 },
        { x: clampStart(x), y: 200 },
      ];
    };
    expect(near(drawnLines(mounted.scene()))).toEqual([
      ...expected(BASE),
      ...expected(70),
    ]);
    __startPendingMappers();
    __flushDerived();
    expect(near(drawnLines(mounted.scene()))).toEqual([
      ...expected(BASE),
      ...expected(70),
    ]);
    await mounted.unmount();
  });
});

import pieBasic from "@site/examples/pie/PieBasic.tsx?live";
import pieSelect from "@site/examples/pie/PieSelect.tsx?live";
import polarCenterLabel from "@site/examples/polar/PolarCenterLabel.tsx?live";

# Polar Chart

The `PolarChart` component provides another chart container component in `victory-native`. Its core responsibilities are:

- accepting raw data and metadata in a format that can then be easily transformed and used for charting `Pie` and `Donut` charts.

:::tip

The [example app](https://github.com/FormidableLabs/victory-native-xl/tree/main/example) inside this repo has a lot of examples of how to use the `PolarChart` and its associated components!

:::

## Example

The example below shows the most basic use of the `PolarChart`: it takes the data and its keys, and a `Pie.Chart` child draws one slice per datum.

<LiveExample example={pieBasic} gallery="health/activity-split" />

## Props

### `data` (required)

An array of objects to be used as data points for the chart. A readonly array works too.

### `labelKey` (required)

A `string` value indicating the _key_ of each `data[number]` object to be used as the slice's label: `slice.label` in the `Pie.Chart` render function, and the default text of `Pie.Label`. A selection is kept by this value when the data changes (see [`chartPressState`](#chartpressstate)). The value of the label can be a `string` | `number`; `slice.label` is always a string (a number becomes its text).

### `valueKey` (required)

A `string` value indicating the _key_ of each `data[number]` object to be used to draw a slice of the Pie.

:::info
The `valueKey` prop must be a key for a field that has a `number` value. That is, only `number`s can be used as dependent values for charting purposes.
:::

### `colorKey` (required)

A `string` value indicating the _key_ of each `data[number]` object to be used as the color of each slice of the Pie.

:::info
The `colorKey` prop must be a key for a field that has a Skia `Color` value.
:::

### `children`

The children of a `PolarChart` are drawn on its Skia canvas. Usually this is a `Pie.Chart` (**see the [Pie Chart](/docs/polar/pie/pie-charts) for more details**), but any Skia element renders too, for example a center label (see [`usePolarChartContext`](#usepolarchartcontext)), a background `Fill`, or a second `Pie.Chart` with a different `size` for nested rings.

:::info
Skia blend modes (such as `blendMode` on `Pie.Slice`) only mix with pixels already drawn on the same canvas. A React Native `View` behind the chart is not part of the canvas, so to blend slices with a background, draw the background inside the chart (for example `<Fill color="white" />` before the `Pie.Chart`).
:::

### `containerStyle`

A `StyleProp<ViewStyle>` that styles the `View` which wraps the `Canvas` of the `Polar` chart.

### `canvasStyle`

A `StyleProp<ViewStyle>` that styles the `Canvas` upon which the `Polar` chart is drawn.

### `contexts`

An array of React contexts to make available to the components you render inside the chart. The chart is drawn on a Skia canvas, which React renders separately from the rest of your app, so your own contexts are only visible to chart children when they are listed here. See [`CartesianChart`'s `contexts` prop](../cartesian/cartesian-chart.md#contexts) for an example.

### `explicitSize`

An object `{ width: number; height: number }` that seeds chart dimensions without waiting for React Native `onLayout`. **Required when using `headless`.** See [Headless rendering](../headless-rendering.md).

### `headless`

When `true` (and `explicitSize` is set), renders a Skia-only subtree with no `View`, `Canvas`, or gesture handlers—intended for offscreen render hosts. See [Headless rendering](../headless-rendering.md).

### `chartPressState`

One or more press states from [`usePolarPressState`](#usepolarpressstate). When set, a long press on the chart activates the state, and dragging scrubs from slice to slice: each finger picks the slice under its **angle** from the center, also in a donut's hole and past the edge. Pass an array to track several fingers at once: each finger that lands takes the next free state. See the [pie press guide](/docs/polar/pie/pie-press).

```tsx
import { Pie, PolarChart, usePolarPressState } from "victory-native";

function MyChart() {
  const { state, isActive } = usePolarPressState();

  return (
    <PolarChart
      data={DATA}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      chartPressState={state} // 👈 enable press and scrub
    >
      <Pie.Chart />
    </PolarChart>
  );
}
```

The press state keeps its values after the finger lifts, so the last pressed slice stays readable. When the chart's values or labels change, an idle state resets to "no match" and a pressed one re-reads the slice under the finger; new colors alone are not a change. Unmounting the chart deactivates its states.

A press state can also hold a **selection**, which it shows whenever no finger drives it: from `initialSelectedIndex`, the [`ref`](#ref) actions, a tap (`chartPressConfig.tap`), or the end of a press (`chartPressConfig.selectOnRelease`). Selections work as on `CartesianChart` ([Selection](/docs/cartesian/chart-gestures#selection)), keyed by the `labelKey` value: when the data changes, a selection stays on the same label, and is cleared when that label is gone. A selected state shows the slice's `matchedIndex` and `value`, with `angle`, `radius` and `centroid` at the middle of the slice on the first ring that draws it; `isActive` is `false` and `isSelected` is `true`. The cases listed under [Selection](/docs/cartesian/chart-gestures#selection) apply here too: a selection made before data waits for it (`isSelected` `true`, `matchedIndex` that index, other values 0), `select` at mount belongs in `useEffect`, `data` set to `[]` clears a selection, and with `selectOnRelease` a cancelled press also selects.

### `chartPressConfig`

Configures the press gesture, as on `CartesianChart`. Every key is optional:

- `pan`: the press's pan gesture configuration (below).
- `tap`: `true` to select a slice with a quick tap (one finger, moved at most 10 px, lifted before the press activates) on the first press state. A tap hits the slice **as drawn**: the donut hole, pad gaps, rounded-off corners and the outside miss, and a miss clears the selection, as does a tap on the selected slice. The press itself still picks by angle. While slices animate, a tap hits their final shape. Off by default; without it, a quick tap does nothing.
- `selectOnRelease`: a press ends by selecting the last slice it showed, instead of returning to the previous selection. Off by default.
- `hover`: a mouse or trackpad pointer over the chart drives the first press state, without selecting. It hits the slice as drawn, as a tap does: in the donut hole, a pad gap or outside the pie, `isActive` turns false and the state shows its selection, if any. On by default on the web when the primary pointer can hover (a mouse or trackpad); off in phone browsers and on native. See [Hover](../cartesian/chart-gestures.mdx#hover).

`pan` accepts `ChartPressPanConfig`, whose options (`activateAfterLongPress`, `activeOffsetX`, `activeOffsetY`, `failOffsetX`, `failOffsetY`, `simultaneousWithExternalGesture`) correspond to the [React Native Gesture Handler pan gesture configuration](https://docs.swmansion.com/react-native-gesture-handler/docs/api/gestures/pan-gesture#configuration). By default the press activates after a 100 ms long press.

```tsx
<PolarChart
  // ...
  chartPressState={state}
  chartPressConfig={{ pan: { activateAfterLongPress: 0 } }} // 👈 press at once
>
```

With a `transformState` and pinch enabled, a pinch must have both fingers down before the press activates (100 ms by default). A finger held still for longer starts a press, and a second finger then joins the press instead of pinching. While the chart's own pan or pinch is active, a finger that lands never starts a press, so a second finger that lands during a one-finger pan zooms.

### `ref`

A ref object that receives the chart's canvas and actions (`PolarChartRef`):

- `canvas`: the Skia canvas ref, for `makeImageSnapshot()` and similar calls. It is `null` in headless mode, where no `Canvas` is mounted.
- `actions`: the chart's actions (`PolarActionsHandle`):
  - `select(state, index)`: select the slice at a data index on one of the chart's press states.
  - `clearSelection(state)`: clear one of the chart's press states' selection.
  - `resetViewport(options?)`: show the untransformed chart again; `{ animate: true }` eases there. It needs a `transformState`.

`select` and `clearSelection` do nothing, and warn once in development, for a press state that is not one of the chart's `chartPressState`, and `select` for an index outside the data. To select by label, find the index first:

```tsx
import { useRef } from "react";
import {
  Pie,
  PolarChart,
  type PolarChartRef,
  usePolarPressState,
} from "victory-native";

function MyChart() {
  const { state } = usePolarPressState();
  const chartRef = useRef<PolarChartRef>(null);

  const selectLabel = (label: string) => {
    const index = DATA.findIndex((datum) => datum.label === label);
    if (index === -1) chartRef.current?.actions.clearSelection(state);
    else chartRef.current?.actions.select(state, index);
  };

  const snapshot = () => chartRef.current?.canvas?.makeImageSnapshot();

  return (
    <PolarChart
      ref={chartRef}
      data={DATA}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      chartPressState={state}
    >
      <Pie.Chart />
    </PolarChart>
  );
}
```

In the example below, the chips call `select` and `clearSelection` through the chart's `ref`, and a tap on a slice selects it too.

<LiveExample
  example={pieSelect}
  hint="Tap a chip or a slice to select it. Tap it again to clear."
  gallery="health/activity-split"
/>

### `actionsRef`

Receives the same actions as `ref.actions`. Pass a Reanimated shared value to call the actions from a worklet, for example a custom gesture; from JS, use `ref`. A ref object also works.

```tsx
import { Gesture } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import {
  Pie,
  PolarChart,
  usePolarPressState,
  type PolarActionsHandle,
} from "victory-native";

function FirstSliceOnDoubleTap() {
  const { state } = usePolarPressState();
  const actionsRef = useSharedValue<PolarActionsHandle | null>(null);
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      actionsRef.value?.select(state, 0);
    });

  return (
    <PolarChart
      data={DATA}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      chartPressState={state}
      actionsRef={actionsRef}
      customGestures={Gesture.Race(doubleTap)}
    >
      <Pie.Chart />
    </PolarChart>
  );
}
```

### `customGestures`

A gesture composed with the `Gesture` API of React Native Gesture Handler (for example `Gesture.Race(tap)`), raced with the chart's own press and transform gestures. Use it to add, for example, a tap gesture to the chart. To type a variable that holds one, use `ReturnType<typeof Gesture.Race>`; Gesture Handler 3's own `ComposedGesture` type is for its hook gestures, which the chart does not accept.

### `gestureHandlerConfig`

Configures the underlying `GestureDetector`, as on `CartesianChart` (for example `{ enableContextMenu: false }` on web).

### `transformState`

A transform state from `useChartTransformState`. When set, the chart can be panned and pinch-zoomed. Presses stay correct while the chart is transformed: the pointer is mapped back through the transform before the hit test, so `radius` and `centroid` are in the untransformed chart's pixels. See [Pan and Zoom](/docs/pan-zoom).

### `transformConfig`

Configures the gestures and limits of `transformState`:

```ts
{
  pan?: PanTransformGestureConfig; // as on CartesianChart
  pinch?: PinchTransformGestureConfig; // as on CartesianChart
  zoomLimits?: {
    x?: { min?: number; max?: number }; // scale factors, 1 = unzoomed
    y?: { min?: number; max?: number };
  };
  panBounds?: "canvas"; // the view cannot be panned past the canvas edges
  overscroll?: "clamp" | "rubberBand"; // at the bounds: stop (default), or resist and spring back
  momentum?: boolean | { deceleration?: number }; // keep panning after the finger lifts
}
```

With `panBounds: "canvas"`, the view cannot be panned past the canvas edges, and a view zoomed out past the canvas is centered. Bounds and zoom limits apply to gestures and to writes to `transformState.matrix`. By default the transform is unbounded and unlimited. `overscroll` and `momentum` work as on `CartesianChart` ([Momentum, snapping and rubber band](/docs/pan-zoom#momentum-snapping-and-rubber-band)); `snap` is Cartesian only.

```tsx
const { state: transformState } = useChartTransformState();

<PolarChart
  // ...
  transformState={transformState}
  transformConfig={{
    panBounds: "canvas",
    zoomLimits: { x: { min: 1, max: 3 }, y: { min: 1, max: 3 } },
  }}
>
```

## Hooks

### `usePolarPressState`

```ts
usePolarPressState(options?: {
  initialSelectedIndex?: number;
  onSelectionChange?: (index: number | null) => void;
}): { state: PolarPressState; isActive: boolean; isSelected: boolean };
```

`initialSelectedIndex` selects a slice (a data index) at mount, shown once the chart has data; it is read once, like `useState`'s initial value. `onSelectionChange` is called on the JS thread with the selected index, or `null` when the selection is cleared.

`state` is a `PolarPressState` to pass to `chartPressState`; its fields are Reanimated shared values:

| Field          | Meaning                                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `isActive`     | `true` while a finger (or, with `hover`, the pointer) drives this state.                                                            |
| `isSelected`   | `true` while this state holds a selection.                                                                                          |
| `matchedIndex` | Index into `data` of the slice the state shows (pressed or selected), or `-1` for none. A slice with a zero value is never matched. |
| `value`        | That slice's `valueKey` value, or `0`.                                                                                              |
| `angle`        | The finger's angle from the center, in degrees `[0, 360)`; `0` is 3 o'clock, increasing clockwise.                                  |
| `radius`       | The finger's distance from the center, in pixels before the chart transform.                                                        |
| `centroid`     | `{ x, y }`: the middle of that slice (mid-angle, mid-radius), in pixels before the chart transform.                                 |

`isActive` and `isSelected` (the other return values) mirror `state.isActive` and `state.isSelected` as React state, for re-rendering when the press starts or ends or the selection changes.

For a half-circle gauge (`circleSweepDegrees` below 360), a finger outside the drawn arc picks the nearer end slice. When several `Pie.Chart` rings are drawn in one chart, the finger picks in the ring nearest to it by radius. Where slices overlap, a tap hits the one drawn on top, the later child of `PolarChart`, and a press picks the earlier child. One limit: `Pie.Chart`s rendered together by one component of your own are ordered for taps by when they mounted, so after one of them remounts (for example on a `key` change), taps treat it as drawn on top of the others from that component.

### `usePolarChartContext`

Returns `{ canvasSize: { width, height } }` for the nearest `PolarChart`. Use it in custom Skia children, for example to place a label at the center of the canvas. It throws when called outside a `PolarChart`.

```tsx
import { Text, type SkFont } from "react-native-skia";
import { usePolarChartContext } from "victory-native";

function CenterTitle({ font }: { font: SkFont | null }) {
  const { canvasSize } = usePolarChartContext();
  if (!font) return null;
  const width = font.measureText("Total").width;
  return (
    <Text
      font={font}
      text="Total"
      x={canvasSize.width / 2 - width / 2}
      y={canvasSize.height / 2}
    />
  );
}
```

The example below draws the total in the hole of a donut. The pie is centered in the canvas, so the canvas center is the hole's center.

<LiveExample example={polarCenterLabel} />

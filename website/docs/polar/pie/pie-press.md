import piePress from "@site/examples/pie/PiePress.tsx?live";
import pieSelect from "@site/examples/pie/PieSelect.tsx?live";

# Pressing a Pie

`PolarChart` takes a `chartPressState`, like `CartesianChart`. A long press on the chart picks a slice, and dragging scrubs from slice to slice. This guide builds a donut that dims the other slices while one is pressed and shows the pressed value in the hole, then keeps a slice selected after the finger lifts.

<LiveExample
  example={piePress}
  hint="Press and hold a slice, then drag around the ring. With a mouse, hover over the slices."
/>

## Pressing by angle

Create a press state with `usePolarPressState` and pass it to the chart:

```tsx
import { View } from "react-native";
import { Pie, PolarChart, usePolarPressState } from "victory-native";

const DATA = [
  { label: "Rent", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#ff9f0a" },
  { label: "Travel", value: 300, color: "#30d158" },
  { label: "Other", value: 150, color: "#bf5af2" },
];

export function SpendingDonut() {
  const { state } = usePolarPressState();

  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={state} // 👈 enable press and scrub
      >
        <Pie.Chart innerRadius="50%" />
      </PolarChart>
    </View>
  );
}
```

The slice is chosen by the finger's **angle** around the center, not by the exact shape under it. A finger in the hole, in the gap between two slices, or just past the edge still picks the slice in that direction, so scrubbing never drops the slice. The press state's shared values hold the result:

- `matchedIndex`: the index into `data` of the pressed slice, or `-1`;
- `value`: that slice's value;
- `angle` and `radius`: where the finger is, measured from the center;
- `centroid`: the middle of the pressed slice, for placing a marker.

A slice with a value of `0` is never picked. On a half-circle gauge (`circleSweepDegrees={180}`), a finger below the arc picks the nearer end slice.

## Highlighting the pressed slice

Each `Pie.Slice` can sit in a Skia `Group` whose `opacity` is derived from the press state, so the highlight runs on the UI thread without re-rendering React:

```tsx
import { Group } from "react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import { Pie, type PieSliceData, type PolarPressState } from "victory-native";

function HighlightedSlice({
  slice,
  state,
}: {
  slice: PieSliceData;
  state: PolarPressState;
}) {
  const opacity = useDerivedValue(() => {
    if (!state.isActive.value || state.matchedIndex.value < 0) return 1;
    return state.matchedIndex.value === slice.index ? 1 : 0.35;
  });

  return (
    <Group opacity={opacity}>
      <Pie.Slice />
    </Group>
  );
}

// In the chart:
<Pie.Chart innerRadius="50%">
  {({ slice }) => <HighlightedSlice slice={slice} state={state} />}
</Pie.Chart>;
```

`slice.index` is the slice's index in `data`, the same index `matchedIndex` reports.

## Ignoring presses in the hole

Because the press picks by angle, a press in the hole is still a match. If a press in the hole should match nothing, compare `radius` with the hole's radius. `usePolarChartContext` gives the canvas size, from which the pie's radius follows: half the smaller side, unless `Pie.Chart` has a `size`.

```tsx
import { useDerivedValue } from "react-native-reanimated";
import { type PolarPressState, usePolarChartContext } from "victory-native";

const HOLE = 0.5; // matches innerRadius="50%"

function usePressedOutsideHole(state: PolarPressState) {
  const { canvasSize } = usePolarChartContext();
  const holeRadius = (Math.min(canvasSize.width, canvasSize.height) / 2) * HOLE;

  return useDerivedValue(
    () =>
      state.isActive.value &&
      state.matchedIndex.value >= 0 &&
      state.radius.value >= holeRadius,
  );
}
```

`radius` is in the chart's own pixels: with a `transformState`, the finger is mapped back through the pan and zoom first, so the comparison still holds on a zoomed chart.

## A center label {#a-centre-label}

Any Skia element can be a child of `PolarChart`. A center label reads the pressed value and measures its width on the UI thread to stay centered:

```tsx
import { Text, type SkFont } from "react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import { type PolarPressState, usePolarChartContext } from "victory-native";

function CenterLabel({
  font,
  state,
}: {
  font: SkFont | null;
  state: PolarPressState;
}) {
  const { canvasSize } = usePolarChartContext();
  const text = useDerivedValue(() =>
    state.isActive.value && state.matchedIndex.value >= 0
      ? `$${state.value.value}`
      : "",
  );
  const x = useDerivedValue(
    () => canvasSize.width / 2 - (font?.measureText(text.value).width ?? 0) / 2,
  );

  if (!font) return null;
  return <Text font={font} text={text} x={x} y={canvasSize.height / 2 + 6} />;
}
```

## Putting it together

```tsx
import { View } from "react-native";
import { useFont } from "react-native-skia";
import { Pie, PolarChart, usePolarPressState } from "victory-native";
import inter from "./assets/inter-medium.ttf";

export function SpendingDonut() {
  const { state } = usePolarPressState();
  const font = useFont(inter, 18);

  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        chartPressState={state}
      >
        <Pie.Chart innerRadius="50%">
          {({ slice }) => <HighlightedSlice slice={slice} state={state} />}
        </Pie.Chart>
        <CenterLabel font={font} state={state} />
      </PolarChart>
    </View>
  );
}
```

The example at the top of this page is this chart in one file, with a label color for light and dark backgrounds.

The press state keeps its last values after the finger lifts; `isActive` turns `false`. The snippets above check `isActive`, so the highlight and the label clear on release.

## Keeping a slice selected

A press state can hold a **selection**: a slice it shows whenever no finger is down, with `isSelected` `true`. Turn on `tap` to select a slice with a quick tap, and `selectOnRelease` to keep the slice a press ends on:

```tsx
const { state } = usePolarPressState({
  onSelectionChange: (index) => console.log("selected", index),
});

<PolarChart
  data={DATA}
  labelKey="label"
  valueKey="value"
  colorKey="color"
  chartPressState={state}
  chartPressConfig={{ tap: true, selectOnRelease: true }}
>
  {/* ... */}
</PolarChart>;
```

A press, a tap and hover find their slice differently:

- A **press** picks by angle, so scrubbing never drops the slice.
- A **tap** hits the slice as drawn. A tap in the donut hole, in a pad gap, on a rounded-off corner or outside the pie misses and clears the selection, and a tap on the selected slice clears it too.
- A **hovering pointer** (`chartPressConfig.hover`) hits the slice as drawn, as a tap does. Over the hole, a gap or the outside, `isActive` turns false and the state shows its selection, if any.

To keep the highlight and the center label while a slice is selected, check `isSelected` as well as `isActive`. A selected state shows its slice's `matchedIndex`, `value` and `centroid`:

```tsx
const opacity = useDerivedValue(() => {
  const showing = state.isActive.value || state.isSelected.value;
  if (!showing || state.matchedIndex.value < 0) return 1;
  return state.matchedIndex.value === slice.index ? 1 : 0.35;
});
```

`usePolarPressState({ initialSelectedIndex })` selects a slice at mount, and the chart's [`ref`](/docs/polar/polar-chart#ref) actions select and clear from code. When the data changes, a selection stays on the same label. The `/selection` screen of the example app has a donut with taps, a hole and pad gaps.

The example below keeps the selected index in React state with `onSelectionChange`, and dims the other slices with `Pie.Slice`'s `opacity` prop, so it needs no worklets. The chips select and clear with the chart's `ref` actions.

<LiveExample
  example={pieSelect}
  hint="Tap a slice or a chip to select it. Tap it again, or tap the hole, to clear."
  gallery="health/activity-split"
/>

To use two fingers at once, pass an array of press states, as in the [multi-press guide](/docs/cartesian/guides/multi-press). The `/polar-press-debug` screen of the example app shows pies, a donut, a gauge and nested rings with press states.

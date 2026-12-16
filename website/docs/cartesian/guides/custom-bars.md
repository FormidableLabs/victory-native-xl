import customBarsSimple from "@site/examples/guides/CustomBarsSimple.tsx?live";
import customBarsPressed from "@site/examples/guides/CustomBarsPressed.tsx?live";
import customBarsBand from "@site/examples/guides/CustomBarsBand.tsx?live";

# Custom Bars

In this guide, we'll show you how to create custom bars in a Cartesian chart.

This first example shows how to customize individual bars without any children based on their index in the data array.

## Simple Customization Example

Map over the points of one y key and render one `Bar` per point. Each `Bar` gets its point as a one-element array, and `barCount` keeps it about as wide as a bar in a full bar chart:

```tsx
{
  ({ points, chartBounds }) =>
    points.highTmp.map((point, index) => (
      <Bar
        key={index}
        barCount={points.highTmp.length}
        points={[point]} // 👈 the single point, as a one-element array
        chartBounds={chartBounds}
        color={index === DATA.length - 1 ? "#ff9f0a" : "#0a84ff"} // 👈 customize as needed!
      />
    ));
}
```

<LiveExample example={customBarsSimple} gallery="weather/precipitation" />

## Slightly More Complicated Customization Example

This second example shows how to customize individual bars with children. The pressed bar gets a different gradient. The press state lives on the UI thread, so a reaction copies its `matchedIndex` to React state with `scheduleOnRN` from `react-native-worklets`:

```tsx
const DEFAULT_INDEX = 2;

const { state } = useChartPressState({ x: 0, y: { highTmp: 0 } });
const [activeIndex, setActiveIndex] = useState(DEFAULT_INDEX);

// 👇 the pressed bar's index, or a default when nothing is pressed
useAnimatedReaction(
  () => state.matchedIndex.value,
  (index) => {
    scheduleOnRN(setActiveIndex, index < 0 ? DEFAULT_INDEX : index);
  },
);
```

Each `Bar` then picks its `LinearGradient` colors with `index === activeIndex`.

<LiveExample
  example={customBarsPressed}
  hint="Move the pointer over the bars, or press and hold, then drag."
  gallery="health/steps-week"
/>

`index === activeIndex` compares a position in `points` with `matchedIndex`, an index in `DATA`. They match because `DATA` is in x order. If your data is not, sort it by x before you pass it to the chart.

Each `Bar` here is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)). A custom bar you draw yourself from `useBarPath` (or another path hook) is not: lane and mark taps do not find it.

## Custom Bars in Band Layout

The examples above pass `barCount` because each `Bar` gets one point, and in the default point layout a single point would otherwise take the whole plot width. With `categoryLayout="band"` on the chart, every bar takes its width from the band step, so you can leave `barCount` out. The bars at the plot edges are whole (in the point layout above, they are cut in half), and lines or scatter points drawn in the same chart sit at the band centers. See [band layout](../cartesian-chart.md#band-layout).

<LiveExample example={customBarsBand} />

If you compute widths yourself, call `useBarWidth` inside the chart: it follows the band. `getBarWidth` has no access to the chart and always measures point layout.

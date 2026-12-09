import stackedBarBasic from "@site/examples/bar/StackedBarBasic.tsx?live";
import stackedBarOptions from "@site/examples/bar/StackedBarOptions.tsx?live";

# `StackedBar` (Component)

The `StackedBar` component takes an **array of `Points[]`** as `points`, a `ChartBounds` object, a `colors` array, a `barOptions` render prop to customize each stack segment, and some options for styling/animating, and returns a Skia `Path` element which draws the stacked bar chart.

Stacks always start from 0: `StackedBar` does not take the [`baseline`](./bar.md#baseline) prop of `Bar`.

:::tip

The [example app](https://github.com/FormidableLabs/victory-native-xl/tree/main/example) inside this repo has a lot of examples of how to use the `StackedBar` chart and its associated components and props!

:::

## Example

Set the y `domain` yourself so it covers the stack totals: the chart measures the largest single value, not the sum of a stack.

<LiveExample example={stackedBarBasic} gallery="health/sleep-stages" />

## Taps

Each segment of a `StackedBar` is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)). With the default `hitMode`, `yIndex` after a tap is the segment under the tap, and `-1` above the bar. List the bar's keys first in `yKeys`, in `points` order. Keys that come after them in `yKeys`, on the same y axis, stack on top of the bar, so a tap above it can name one of them. Bars you draw yourself from `useStackedBarPaths` are not tap targets.

## Props

### `points`

An array of `PointsArray` values that come from the fields of the `points` object, as illustrated in the example above, in the stack order (the first one sits next to 0). You need to specify each key; you can't just do `points={[...points]}`. List their keys first in `yKeys`, in the same order, so `yIndex` names the drawn segment.

On a chart with several `yAxis` entries, the stack is in the units of the axis that places the key of the first array that has points (the last entry whose `yKeys` lists it). Stack keys from one axis. Points you build yourself lose that link and use the first axis. A press reads the stack for `yIndex` on the axis that places the first key in `yKeys`, so list the stack's keys first in `yKeys` too. It does not follow points you build yourself.

### `chartBounds`

A `ChartBounds` object needed to appropriately draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `innerPadding`

An optional `number` between 0 and 1 that sets the share of each bar's slot that stays empty. Defaults to `0.25`. Use `0` for no gap between bars (in point layout, x `domainPadding` can make the bars overlap; see [`Bar`](./bar.md#innerpadding)), and values closer to `1` to make bars increasingly narrow. In point layout (the default), each bar is `(1 - innerPadding)` of the plot width divided by one less than the number of points. With `categoryLayout="band"` on the chart, each bar is `(1 - innerPadding)` of the band step instead; see [band layout](../cartesian-chart.md#band-layout).

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `colors`

The `colors` prop takes an array of `Color` values to use for the bars. The order of the colors should match the order of the `points` prop. When omitted, the colors are `["red", "orange", "blue", "green", "blue", "purple"]`. A `color` that `barOptions` returns wins over it.

### `barWidth`

The `barWidth` prop takes a number and sets the width of the bar to that number. If not provided, the default is determined by the `chartBounds` and number of data points. Takes precedence over the `barCount` prop. Use this for the most fine grained control of bar width.

### `barCount`

The `barCount` prop takes a number and sets the width of the bar as if there were `barCount` bars: `(1 - innerPadding)` of the plot width divided by `barCount`. If not provided, the default is determined by the `chartBounds` and number of data points. This is useful for keeping stacked bar widths stable when the visible data window changes.

The width comes from `barWidth` first, then `barCount`, then the band when the chart has `categoryLayout="band"`, then the point layout.

### `barOptions`

The `barOptions` prop is a render function with a signature like this:

```tsx
type CustomizablePathProps = Partial<
  Pick<PathProps, "color" | "blendMode" | "opacity" | "antiAlias">
>;
barOptions?: ({
    columnIndex,
    rowIndex,
    isBottom,
    isTop,
    seriesIndex,
    datumIndex,
    isStart,
    isEnd,
  }: {
    isBottom: boolean;
    isTop: boolean;
    columnIndex: number;
    rowIndex: number;
    isStart: boolean;
    isEnd: boolean;
    seriesIndex: number;
    datumIndex: number;
  }) => CustomizablePathProps & {
    roundedCorners?: RoundedCorners;
    children?: React.ReactNode;
  };
```

This prop allows you to customize each individual segment in the stacked bar chart. `seriesIndex` and `datumIndex` identify the rendered series and datum: `datumIndex` is the datum's index in `data`, also when the chart sorts by x (for points you build, its index in `points`). `columnIndex` (the same as `seriesIndex`) and `rowIndex` (the same as `datumIndex`) are kept for backwards compatibility. `isStart` identifies the segment closest to the baseline for that positive or negative stack, and `isEnd` identifies the outer visible end of that stack. `isBottom` and `isTop` remain available for vertical stacked bars and are derived from `isStart`/`isEnd`, including negative values. A zero-valued segment has all four set to `false`. You can also customize the `children` of each segment, allowing for things like `LinearGradients`, etc. `StackedBar` itself takes no `children`. See the example repo for more information.

<LiveExample example={stackedBarOptions} hint="Pick a series: barOptions dims the other segments by seriesIndex." />

For stacked bars inside `CartesianChart orientation="horizontal"`, use [`HorizontalStackedBar`](./horizontal-stacked-bar.md).

**Gallery examples:** [Sleep stages](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/sleep-stages.tsx), [Traffic heatmap](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/traffic-heatmap.tsx). See the [Gallery](../../gallery.md) for more.

import useBarPathOutline from "@site/examples/bar/UseBarPathOutline.tsx?live";

# `useBarPath`

The `useBarPath` hook takes a `PointsArray` input, a `ChartBounds` object, and an "inner padding" value, and returns a Skia `SkPath` path object that represents the path for that bar chart.

## Example

The hook gives the same path `Bar` draws, so you can paint it your own way. This example fills the bars lightly and strokes their outline. Call the hook in a component of its own, not in the render function.

<LiveExample example={useBarPathOutline} />

## Arguments

`useBarPath` has a function signature as follows:

```ts
useBarPath(
  points: PointsArray,
  chartBounds: ChartBounds,
  innerPadding?: number,
  roundedCorners?: RoundedCorners,
  barWidth?: number,
  barCount?: number,
  baseline?: number,
): { path: SkPath; barWidth: number; }
```

### `points`

The `points` argument is a `PointsArray` array used to generate the bars' path. Generally, this array comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above. On a chart with several `yAxis` entries, the bars measure from the axis that places the points' key, as on [`Bar`](./bar.md#points).

### `chartBounds`

A `ChartBounds` object needed to appropriately draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `innerPadding`

An optional `number` between 0 and 1 that sets the share of each bar's slot that stays empty. Defaults to `0.2` (the `Bar` component defaults to `0.25`). Use `0` for no gap between bars, and values closer to `1` to make bars increasingly narrow. In point layout each bar is `(1 - innerPadding)` of the plot width divided by one less than the number of points; with `categoryLayout="band"` on the chart it is `(1 - innerPadding)` of the band step.

### `roundedCorners`

An optional `RoundedCorners` object for generating a rounded bar path. Each radius is capped to half of the bar's shorter side (its width or its length). See [`Bar`](./bar.md#roundedcorners).

### `barWidth`

An optional explicit bar width. This takes precedence over `barCount` and the computed width. Explicit `0` is respected.

### `barCount`

An optional count used to compute bar width as if there were `barCount` bars: `(1 - innerPadding)` of the plot width divided by `barCount`. This is useful for keeping bar widths stable when rendering dynamic subsets of a larger dataset.

### `baseline`

An optional value in the data units of the points' y axis where the bars start; `0` when omitted. See [`Bar`](./bar.md#baseline). `useHorizontalBarPath` takes the same trailing argument, in x-axis data units.

## Returns

Returns an object with the following fields.

### `path`

The `SkPath` path object to be used as the `path` argument of a Skia `<Path />` element.

### `barWidth`

A `number` representing the width of each bar.

## Related sizing helpers

`useBarWidth` and `getBarWidth` are also exported for custom bar overlays that need to share the built-in bar width calculation without generating a Skia path. `createRoundedRectPath` is exported for custom bars that need the same rounded corners as the built-in `Bar`, `BarGroup`, and `StackedBar` components: it returns the `NonUniformRRect` those components add to their paths.

`useBarWidth` reads the chart, so it follows `categoryLayout="band"` and matches the bars the chart draws. `getBarWidth` is a plain function with no access to the chart: it always measures point layout (or your `barCount`), so call `useBarWidth` inside a band chart.

```ts
const barWidth = getBarWidth({
  points,
  chartBounds,
  innerPadding: 0.25,
  barCount: maxVisibleBars,
});
```

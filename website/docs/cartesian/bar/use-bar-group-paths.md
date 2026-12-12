import useBarGroupPathsTarget from "@site/examples/bar/UseBarGroupPathsTarget.tsx?live";

# `useBarGroupPaths`

The `useBarGroupPaths` hook takes an _array_ of `PointsArray`, a `ChartBounds` object, and some padding options, and returns a list of `SkPath` paths and some details about the spacing of the bars.

## Example

The hook gives one path per series, so each series can be painted its own way. This example fills the actual values and outlines the targets beside them. Call the hook in a component of its own, not in the render function.

<LiveExample example={useBarGroupPathsTarget} />

## Arguments

`useBarGroupPaths` has a function signature as follows:

```ts
useBarGroupPaths(
  points: PointsArray[],
  chartBounds: ChartBounds,
  betweenGroupPadding?: number,
  withinGroupPadding?: number,
  roundedCorners?: RoundedCorners,
  barWidth?: number,
  barCount?: number,
): { paths: SkPath[]; barWidth: number; groupWidth: number; gapWidth: number; }
```

### `points`

The `points` argument is an _array_ of `PointsArray` arrays used to generate the bars' paths. Generally, these arrays come from fields of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above. On a chart with several `yAxis` entries, each array measures from the axis that places its key, as on [`BarGroup.Bar`](./bar-group.md#points). The hook builds the paths from the arrays it gets, so slices or copies you make while rendering draw the current data. To keep the paths over renders that do not change the data, pass the same array each time, for example from `useMemo`.

### `chartBounds`

A `ChartBounds` object needed to appropriately draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `betweenGroupPadding`

An optional `number` between 0 and 1 that sets the share of each group's slot that stays empty between groups. Defaults to `0` (the `BarGroup` component defaults to `0.25`). With band layout, use `0` for no gap between groups. Use values closer to `1` to make bars increasingly narrow. Each group is `(1 - betweenGroupPadding)` of the plot width divided by the number of groups, or of the band step with `categoryLayout="band"`. See [`BarGroup`](./bar-group.md#betweengrouppadding).

### `withinGroupPadding`

An optional `number` between 0 and 1 that sets the share of the group width that stays empty between the bars _within a group_. Defaults to `0` (the `BarGroup` component defaults to `0.25`). Use `0` for no gap between bars within a group, and values closer to `1` to make bars increasingly narrow.

### `roundedCorners`

An optional `RoundedCorners` object for generating rounded grouped bar paths. Each radius is capped to half of the bar's shorter side (its width or its length).

### `barWidth`

An optional explicit bar width for each bar within the group. This takes precedence over `barCount` and the computed width. Explicit `0` is respected.

### `barCount`

An optional count that sizes each bar as if the group held `barCount` bars instead of `points.length`. It does not change the group width. See [`BarGroup`](./bar-group.md#barcount).

## Returns

`useBarGroupPaths` returns an object with the following fields.

### `paths`

An array of `SkPath` path objects, one per `PointsArray` in `points` and in the same order, each to be used as the `path` argument of a Skia `<Path />` element.

### `barWidth`

A `number` representing the width of each bar.

### `groupWidth`

A `number` representing the width of each bar group.

### `gapWidth`

A `number` representing the gap size between each bar in a group.

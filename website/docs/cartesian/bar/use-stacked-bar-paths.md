import useStackedBarPathsOutline from "@site/examples/bar/UseStackedBarPathsOutline.tsx?live";

# `useStackedBarPaths`

The `useStackedBarPaths` hook takes an _array_ of `PointsArray`, a `ChartBounds` object, a `barOptions` render prop, an array of colors of type `Color` and some padding options, and returns a list of `StackedBarPath[]` paths.

## Example

Each returned entry is one segment, with its path, color and a stable `key`. This example draws every segment as a light fill with an outline in its color. Call the hook in a component of its own, not in the render function.

<LiveExample example={useStackedBarPathsOutline} />

## Arguments

`useStackedBarPaths` has a function signature as follows:

```ts
useStackedBarPaths({
  points: PointsArray[];
  chartBounds: ChartBounds;
  innerPadding?: number;
  barWidth?: number;
  barCount?: number;
  colors?: Color[];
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
}): StackedBarPath[];
```

### `points`

The `points` argument is an _array_ of `PointsArray` arrays used to generate the bars' paths. On a chart with several `yAxis` entries, the stack is in the units of the axis that places the key of the first array that has points, as on [`StackedBar`](./stacked-bar.md#points). The hook builds the paths from the arrays it gets, so slices or copies you make while rendering draw the current data. To keep the paths over renders that do not change the data, pass the same array each time, for example from `useMemo`.

### `chartBounds`

A `ChartBounds` object needed to appropriately draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `colors`

The `colors` prop takes an array of `Color` values to use for the bars. The order of the colors should match the order of the `points` prop. When omitted, the colors are `["red", "orange", "blue", "green", "blue", "purple"]`. A `color` that `barOptions` returns wins over it.

### `innerPadding`

An optional `number` between 0 and 1 that sets the share of each bar's slot that stays empty. Defaults to `0.25`. See [`StackedBar`](./stacked-bar.md#innerpadding).

### `barWidth`

An optional explicit width for each stacked bar. This takes precedence over `barCount` and the computed width.

### `barCount`

An optional count used to compute bar width as if there were `barCount` bars. This is useful for keeping stacked bar widths stable when rendering dynamic subsets of a larger dataset.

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

This prop allows you to customize each individual segment in the stacked bar chart. `seriesIndex` and `datumIndex` identify the rendered series and datum: `datumIndex` is the datum's index in `data`, also when the chart sorts by x (for points you build, its index in `points`). `columnIndex` (the same as `seriesIndex`) and `rowIndex` (the same as `datumIndex`) are kept for backwards compatibility. `isStart` identifies the segment closest to the baseline for that positive or negative stack, and `isEnd` identifies the outer visible end of that stack. `isBottom` and `isTop` remain available for vertical stacked bars and are derived from `isStart`/`isEnd`, including negative values. You can also customize the children of each segment, allowing for things like `LinearGradients`, etc. See the example repo for more information.

## Returns

`useStackedBarPaths` returns an array with the following structure:

```ts
type StackedBarPath = {
  path: SkPath;
  key: string;
  color?: Color;
} & CustomizablePathProps & {
    children?: React.ReactNode;
  };
```

This can then be used to draw the stacked bar chart.

For horizontal stacked paths, use `useHorizontalStackedBarPaths` with `CartesianChart orientation="horizontal"`. Its arguments mirror this hook and its `barOptions` callback receives the horizontal `isLeft` and `isRight` screen-side fields instead of vertical `isBottom` and `isTop` fields.

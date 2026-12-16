import horizontalBarGroupBasic from "@site/examples/bar/HorizontalBarGroupBasic.tsx?live";

# `HorizontalBarGroup` (Component)

The `HorizontalBarGroup` component draws grouped horizontal bars inside a `CartesianChart` with `orientation="horizontal"`.

Use it when each category has multiple numeric series that should render as separate bars within the same category row. Categories still come from `xKey`, and numeric values still come from `yKeys`.

## Example

<LiveExample example={horizontalBarGroupBasic} />

## Taps

Each bar of a `HorizontalBarGroup` is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)). A tapped group member reports the `yIndex` that `hitMode` gives, which is not always its own series. Bars you draw yourself from `useHorizontalBarGroupPaths` or another path hook are not tap targets.

## Props

### `chartBounds`

A `ChartBounds` object needed to draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `betweenGroupPadding`

An optional `number` between 0 and 1 that controls vertical space between category groups. Defaults to `0.25`. Each group is `(1 - betweenGroupPadding)` of the band step with `categoryLayout="band"`, otherwise of the plot height divided by the number of groups. See [`BarGroup`](./bar-group.md#betweengrouppadding) for a live comparison.

### `withinGroupPadding`

An optional `number` between 0 and 1 that controls vertical space between bars within each category group. Defaults to `0.25`. Each bar is `(1 - withinGroupPadding)` of the group height divided by the number of bars.

### `barWidth`

Sets the visual thickness of each horizontal bar. Explicit `barWidth={0}` is respected. If omitted, thickness is computed from the chart's vertical category range, the number of groups, the number of bars per group, and padding.

### `barCount`

Sizes each bar as if the group held `barCount` bars: each bar is `(1 - withinGroupPadding)` of the group height divided by `barCount` instead of by the number of `HorizontalBarGroup.Bar` children. The group height does not change, so a `barCount` above the number of children makes thinner bars with wider gaps.

The bar thickness comes from `barWidth` first, otherwise from the group height and `barCount` (or the number of bars). The group height is `(1 - betweenGroupPadding)` of the band step when the chart has `categoryLayout="band"` (see [band layout](../cartesian-chart.md#band-layout)), otherwise of the plot height divided by the number of groups.

### `onBarSizeChange`

An optional callback of the form:

```ts
onBarSizeChange: (values: {
  barWidth: number;
  groupWidth: number;
  gapWidth: number;
}) => void;
```

For horizontal grouped bars, `barWidth` is visual bar thickness, `groupWidth` is visual group height, and `gapWidth` is the vertical gap between bars inside a category group.

### `baseline`

Where every bar in the group starts along the value axis, in data units. It defaults to `0`. See [`Bar`](./bar.md#baseline).

### `minBarLength`

The shortest every bar in the group is drawn, in pixels (default `0`). See [`Bar`](./bar.md#minbarlength).

### `roundedCorners`

Corner radii for each grouped bar. Each radius is capped to half of the bar's shorter side. For negative horizontal values, left and right corner semantics are flipped so value-end rounding stays on the visible value end.

### `children`

One or more `HorizontalBarGroup.Bar` elements, one for each series in the group. A `.Bar` in a condition or a `map` counts. Other children, and a `.Bar` inside a fragment or another component, are ignored.

## `HorizontalBarGroup.Bar` Props

### `points`

A `PointsArray` for the series. This generally comes from the `points` render argument of `CartesianChart`.

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and animates the path when points change.

### `labels`

Value labels on this child's bars, with the same `{ position, font, color, formatLabel, rotate }` shape as [`HorizontalBar`](./horizontal-bar.md#props). Each label is centered on its own bar within the group, and the formatter's context has `seriesIndex` set to the child's order (0 for the first `HorizontalBarGroup.Bar`).

```tsx
<HorizontalBarGroup chartBounds={chartBounds}>
  <HorizontalBarGroup.Bar
    points={points.y}
    color="red"
    labels={{ position: "right", font }}
  />
  <HorizontalBarGroup.Bar
    points={points.z}
    color="blue"
    labels={{ position: "right", font }}
  />
</HorizontalBarGroup>
```

### `children`

Children are rendered inside the Skia `Path`, which is useful for gradients.

### Paint Properties

`HorizontalBarGroup.Bar` passes the following paint props to the underlying Skia `Path` (`color` is `"red"` when omitted):

- `color`
- `blendMode`
- `opacity`
- `antiAlias`

## Horizontal Mode Notes

- `HorizontalBarGroup` is only supported inside `CartesianChart orientation="horizontal"`.
- Each category group is centered on `points[key].y`.
- Bars within a category group are offset along the vertical screen axis.
- Values above the [`baseline`](#baseline) (0 by default) extend right from it.
- Values below the baseline extend left from it.
- For stacked horizontal bars, use [`HorizontalStackedBar`](./horizontal-stacked-bar.md).

When using `chartPressState`, horizontal grouped bars use the same data-semantic press values documented in [`HorizontalBar`](./horizontal-bar.md). The example app's horizontal grouped route includes an active-row tooltip readout built from `state.x` and the grouped series values.

import barGroupBasic from "@site/examples/bar/BarGroupBasic.tsx?live";
import barGroupPadding from "@site/examples/bar/BarGroupPadding.tsx?live";

# `BarGroup` (Component)

The `BarGroup` component takes a `ChartBounds` object, some options for spacing, and some `BarGroup.Bar` children and returns an array of Skia `Path` elements to draw the grouped bar chart.

## Example

<LiveExample example={barGroupBasic} gallery="city/transit-modes" />

## Taps

Each bar of a `BarGroup` is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)). A tapped group member reports the `yIndex` that `hitMode` gives, which is not always its own series. Bars you draw yourself from `useBarGroupPaths` are not tap targets.

## Props

### `chartBounds`

A `ChartBounds` object needed to appropriately draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `betweenGroupPadding`

An optional `number` between 0 and 1 that sets the share of each group's slot that stays empty between groups. Defaults to `0.25`. With band layout, use `0` for no gap between groups. Use values closer to `1` to make bars increasingly narrow. In point layout (the default), each group is `(1 - betweenGroupPadding)` of the plot width divided by the number of groups, centered on its x value, so the groups at the plot edges are cut in half unless `domainPadding` makes room. With evenly spaced x values, the group centers are the plot width divided by one less than the number of groups apart, so a gap stays between groups at `0`. x `domainPadding` moves the centers closer together but does not make the groups narrower: at `0`, groups overlap when the total x `domainPadding` is more than the plot width divided by the number of groups. Groups can also overlap when the points do not spread evenly across the plot: uneven x values, a log x scale, or a `domain.x` or x `tickValues` wider than the data. With `categoryLayout="band"` on the chart, each group slot is `(1 - betweenGroupPadding)` of the band step instead, so the groups at the plot edges are whole; see [band layout](../cartesian-chart.md#band-layout).

### `withinGroupPadding`

An optional `number` between 0 and 1 that sets the share of the group width that stays empty between the bars _within a group_. Defaults to `0.25`. Use `0` for no gap between bars within a group, and values closer to `1` to make bars increasingly narrow. Each bar is `(1 - withinGroupPadding)` of the group width divided by the number of bars.

<LiveExample example={barGroupPadding} height={340} hint="Change the padding between groups and within each group." />

### `barWidth`

The `barWidth` prop takes a number and sets the width of the bar to that number. If not provided, the default is determined by a combination of the total available width for the group of bars, the number of bars in the group, and the padding between the bars within the group. Takes precedence over `barCount` prop. Use this for the most fine grained control of bar width. Explicit `barWidth={0}` is respected.

### `barCount`

The `barCount` prop takes a number and sizes each bar as if the group held `barCount` bars: each bar is `(1 - withinGroupPadding)` of the group width divided by `barCount` instead of by the number of `BarGroup.Bar` children. It does not change the group width (unlike `barCount` on [`Bar`](./bar.md#barcount)), so a `barCount` above the number of children makes narrower bars with wider gaps. Use it to give charts with different numbers of series the same bar width.

The bar width comes from `barWidth` first, otherwise from the group width and `barCount` (or the number of bars). The group width comes from the band when the chart has `categoryLayout="band"`, otherwise from the point layout.

### `onBarSizeChange`

An optional callback of the form:

```ts
onBarSizeChange: (values: {
  barWidth: number;
  groupWidth: number;
  gapWidth: number;
}) => void;
```

That alerts the consumer when the size of the bars/groups changes, useful for if you're building a custom tooltip and need to know the size of the groups/bars.

### `baseline`

Where every bar in the group starts along the value axis, in data units. It defaults to `0`. Each child reads it in the units of its own y axis, so in a group with bars from two axes the bars can start at different heights. On a vertical `BarGroup`, `top` and `bottom` labels do not move with it (a `bottom` label stays at the plot bottom; a `top` label sits at the value end, inside a bar that ends below its baseline), and `left` and `right` labels center on the bar between its value end and the baseline; on `HorizontalBarGroup` all labels measure from it. See [`Bar`](./bar.md#baseline).

### `minBarLength`

The shortest every bar in the group is drawn, in pixels (default `0`). See [`Bar`](./bar.md#minbarlength).

### `roundedCorners`

The `roundedCorners` prop allows you to customize the roundedness of each corner of a `BarGroup.Bar` component. It's an object type that defines the radii for the top-left, top-right, bottom-right, and bottom-left corners.

- `topLeft?: number`: Defines the radius of the top-left corner of the Bar. If not provided, the default is 0 (no rounding).
- `topRight?: number`: Defines the radius of the top-right corner of the Bar. If not provided, the default is 0 (no rounding).
- `bottomRight?: number`: Defines the radius of the bottom-right corner of the Bar. If not provided, the default is 0 (no rounding).
- `bottomLeft?: number`: Defines the radius of the bottom-left corner of the Bar. If not provided, the default is 0 (no rounding).

Each radius is capped to half of the bar's shorter side (its width or its length), so rounded grouped bars keep valid geometry. As on [`Bar`](./bar.md#roundedcorners), the "top" corners go on the value end, away from the baseline.

### `children`

One or more `BarGroup.Bar` elements (see below), one for each bar in the group. A `.Bar` in a condition or a `map` counts. Other children, and a `.Bar` inside a fragment or another component, are ignored.

## `BarGroup.Bar` Props

### `points`

A `PointsArray` array indicating the dataset to be used for this particular bar. Generally comes from the `points` value of the `CartesianChart` render function argument.

On a chart with several `yAxis` entries, each child measures from the axis that places its key (the last entry whose `yKeys` lists it), so one group can hold bars from two axes, each from its own 0. Points you build yourself lose that link and use the first axis.

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points changes.

### `labels`

Value labels on this child's bars, with the same `{ position, font, color, formatLabel, rotate }` shape as [`Bar`](./bar.md#labels). Each label is centered on its own bar within the group, and the formatter's context has `seriesIndex` set to the child's order (0 for the first `BarGroup.Bar`).

```tsx
<BarGroup chartBounds={chartBounds}>
  <BarGroup.Bar
    points={points.y}
    color="red"
    labels={{ position: "top", font }}
  />
  <BarGroup.Bar
    points={points.z}
    color="blue"
    labels={{ position: "top", font }}
  />
</BarGroup>
```

### `children`

A `children` pass-thru that will be rendered inside of the Skia `Path` element, useful if you'd like to make e.g. a gradient path.

### Paint properties

`BarGroup.Bar` passes the following [painting props](https://wcandillon.github.io/react-native-skia/v2/docs/paint/overview) down to the underlying `Path` component (`color` is `"red"` when omitted):

- `color`
- `blendMode`
- `opacity`
- `antiAlias`

**Gallery examples:** [Transit by mode](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/transit-modes.tsx). See the [Gallery](../../gallery.md) for more.

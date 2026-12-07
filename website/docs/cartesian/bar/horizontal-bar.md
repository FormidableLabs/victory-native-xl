import horizontalBarBasic from "@site/examples/bar/HorizontalBarBasic.tsx?live";

# `HorizontalBar` (Component)

The `HorizontalBar` component draws a single-series horizontal bar chart inside a `CartesianChart` with `orientation="horizontal"`.

Horizontal bar charts keep the usual Victory Native data shape: `xKey` identifies the category field, and `yKeys` identify numeric value fields. In horizontal mode, categories render on the vertical axis and values render on the horizontal axis.

## Example

For a step-by-step walkthrough, see the [horizontal bar chart guide](../guides/horizontal-bar-chart.md).

<LiveExample example={horizontalBarBasic} gallery="city/commute-share" />

## Taps

A `HorizontalBar` is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)). With `"lane"`, a tap anywhere left or right of a bar, within its height, selects it; with `"mark"`, only a tap on the drawn bar does. A bar you draw yourself from `useHorizontalBarPath` is not a tap target.

## Props

`HorizontalBar` mirrors the `Bar` component API:

- `points`: a `PointsArray` from the `CartesianChart` render function.
- `chartBounds`: the `chartBounds` render argument from `CartesianChart`.
- `innerPadding`: controls the vertical space between bars when `barWidth` is not set (default `0.25`).
- `animate`: path animation config.
- `roundedCorners`: corner radii for each bar, named by screen side: `topRight` and `bottomRight` round the value end of a positive bar. On a bar that runs left of its baseline, the left and right radii swap, so they still round the value end.
- `barWidth`: fixed visual bar thickness.
- `barCount`: computes thickness as if there were a fixed number of bars.
- `baseline`: where the bars start, in x-axis data units (default `0`). Bars run from it to their values, `roundedCorners` apply to the end away from it, and `left`/`right` labels sit beyond the bar's ends measured from it. A baseline the x scale cannot place (0 on a log axis) starts the bars at the left edge. See [`Bar`](./bar.md#baseline).
- `lowerPoints`: range bars, each spanning from its `lowerPoints` value to its `points` value; `left`/`right` labels measure from the lower end. See [`Bar`](./bar.md#lowerpoints).
- `minBarLength`: the shortest a bar is drawn, in pixels (default `0`); a zero grows to the right. See [`Bar`](./bar.md#minbarlength).
- `labels`: value labels using the same `{ position, font, color, formatLabel, rotate }` shape as `Bar`. `"left"` and `"right"` sit beyond the bar's ends; `"top"` and `"bottom"` sit above and below the bar, centered on it.
- `children`: rendered inside the Skia `Path`, for example a gradient.
- `color`, `blendMode`, `opacity`, `antiAlias`: paint props for the underlying `Path`.

Thickness comes from `barWidth` first, then `barCount`, then the band when the chart has `categoryLayout="band"` (`(1 - innerPadding)` of the band step, so the bars at the top and bottom edges are whole; see [band layout](../cartesian-chart.md#band-layout)), then the point layout.

## Horizontal Mode Notes

- `domain.x`, `viewport.x`, and `domainPadding.left/right` apply to the numeric value axis.
- `domainPadding.top/bottom` apply to category spacing.
- Bars run from the `baseline` (0 by default) for positive and negative values.
- `points[key].x` is the value endpoint on screen.
- `points[key].y` is the category center on screen.
- `points[key].xValue` remains the raw category value.
- `points[key].yValue` remains the raw numeric value.
- `HorizontalBar` is only supported inside `CartesianChart orientation="horizontal"`.

When using `chartPressState`, the press values keep their data-semantic names:

- `state.x.value.value` is the raw category from `xKey`.
- `state.x.position.value` is the category's vertical screen position.
- `state.y[key].value.value` is the numeric series value.
- `state.y[key].position.value` is the value's horizontal screen position.

For grouped horizontal bars, use [`HorizontalBarGroup`](./horizontal-bar-group.md). For stacked horizontal bars, use [`HorizontalStackedBar`](./horizontal-stacked-bar.md).

**Gallery examples:** [Commute share](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/commute-share.tsx), [Service hours](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/service-hours.tsx), [Ridership targets](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/ridership-targets.tsx). See the [Gallery](../../gallery.md) for more.

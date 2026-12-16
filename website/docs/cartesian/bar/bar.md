import barBasic from "@site/examples/bar/BarBasic.tsx?live";
import barInnerPadding from "@site/examples/bar/BarInnerPadding.tsx?live";
import barRoundedCorners from "@site/examples/bar/BarRoundedCorners.tsx?live";
import barWidthCount from "@site/examples/bar/BarWidthCount.tsx?live";
import barBaseline from "@site/examples/bar/BarBaseline.tsx?live";
import barRange from "@site/examples/bar/BarRange.tsx?live";
import barLabels from "@site/examples/bar/BarLabels.tsx?live";
import barGradient from "@site/examples/bar/BarGradient.tsx?live";

# `Bar` (Component)

The `Bar` component takes a `PointsArray` prop, a `ChartBounds` object, as well as some options for styling/animating, and returns a Skia `Path` element to draw the bar chart.

## Example

<LiveExample example={barBasic} gallery="health/steps-week" />

## Taps

A `Bar` is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)). With `chartPressConfig={{ tap: { target: "lane" } }}`, a tap anywhere above or below a bar, within its width, selects it, so short bars are easy to tap. With `"mark"`, only a tap on the drawn bar selects it. A bar you draw yourself from `useBarPath` or another path hook is not a tap target.

## Props

### `points`

A `PointsArray` array that comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above.

On a chart with several `yAxis` entries, a bar measures from the axis that places its key (the last entry whose `yKeys` lists it): its 0 and `baseline` are in that axis's units. Points you build yourself (for example with `map` and a spread) lose that link and use the first axis; slices and filters of `points` keep it.

### `chartBounds`

A `ChartBounds` object needed to appropriately draw the bars. This generally comes from the `chartBounds` render argument of `CartesianChart`.

### `innerPadding`

An optional `number` between 0 and 1 that sets the share of each bar's slot that stays empty. Defaults to `0.25`. Use `0` for no gap between bars, and values closer to `1` to make bars increasingly narrow. In point layout (the default), each bar is `(1 - innerPadding)` of the plot width divided by one less than the number of points. x `domainPadding` moves the points closer together but does not make the bars narrower, so with x `domainPadding` and a low `innerPadding` the bars can overlap. Bars can also overlap when the x values are not evenly spaced, because the width comes from the number of points, not their spacing. Band layout has neither limit. With `categoryLayout="band"` on the chart, each bar is `(1 - innerPadding)` of the band step instead, so the bars at the plot edges are whole; see [band layout](../cartesian-chart.md#band-layout). The examples on this page use band layout.

<LiveExample example={barInnerPadding} hint="Pick a padding to change the gap between the bars." />

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `roundedCorners`

The `roundedCorners` prop allows you to customize the roundedness of each corner of the Bar component. It's an object type that defines the radii for the top-left, top-right, bottom-right, and bottom-left corners.

- `topLeft?: number`: Defines the radius of the top-left corner of the Bar. If not provided, the default is 0 (no rounding).
- `topRight?: number`: Defines the radius of the top-right corner of the Bar. If not provided, the default is 0 (no rounding).
- `bottomRight?: number`: Defines the radius of the bottom-right corner of the Bar. If not provided, the default is 0 (no rounding).
- `bottomLeft?: number`: Defines the radius of the bottom-left corner of the Bar. If not provided, the default is 0 (no rounding).

Each radius is capped to half of the bar's shorter side (its width or its length), so rounded bars keep valid geometry and short bars get smaller corners. The "top" corners go on the bar's value end, the end away from the [`baseline`](#baseline) (0 by default) on screen, and the "bottom" corners on the baseline end: a bar that hangs down from the baseline has its "top" corners at its lower edge. This also holds on an inverted y domain.

<LiveExample example={barRoundedCorners} hint="Pick a corner setting. The negative bars round their lower end; the capped radius makes round ends." />

### `barWidth`

The `barWidth` prop takes a number and sets the width of the bar to that number. If not provided, the default is determined by the `chartBounds` and number of data points. Takes precedence over the `barCount` prop. Use this for the most fine grained control of bar width. Explicit `barWidth={0}` is respected.

### `barCount`

The `barCount` prop takes a number and sizes the bars as if there were `barCount` bars: each bar is `(1 - innerPadding)` of the plot width divided by `barCount`. If not provided, the default is determined by the `chartBounds` and number of data points. This is useful for keeping a fixed bar width when the visible data window changes.

Without `barCount` or `barWidth`, the point layout divides the plot among all the data points, however much of the data a [`viewport`](../cartesian-chart.md#viewport) shows. With many points under a narrow viewport the bars get very thin: 365 categories under `viewport={{ x: [0, 6] }}` draw bars 1–2 px wide. Pass `barCount` with the number of bars the window shows, or a `barWidth`.

The width comes from `barWidth` first, then `barCount`, then the band when the chart has `categoryLayout="band"`, then the point layout.

<LiveExample example={barWidthCount} hint="Compare the default width with a fixed barWidth and with barCount." />

### `baseline`

The `baseline` prop takes a number in y-axis data units and sets where the bars start. It defaults to `0`. Each bar runs from the baseline to its value, so values below the baseline hang down from it, and `roundedCorners` apply to the end away from the baseline. The baseline does not change the y domain: a baseline outside it starts the bars off the plot, where they are clipped.

```tsx
<Bar points={points.y} chartBounds={chartBounds} baseline={50} />
```

<LiveExample example={barBaseline} hint="Switch between baseline 0 and 50. At 50, scores below it hang down from it." />

To start every bar at the bottom of the plot, whatever the domain, pass the data value at the plot bottom:

```tsx
<CartesianChart data={data} xKey="x" yKeys={["y"]}>
  {({ points, chartBounds, yScale }) => (
    <Bar
      points={points.y}
      chartBounds={chartBounds}
      baseline={yScale.invert(chartBounds.bottom)}
    />
  )}
</CartesianChart>
```

This recipe is for bars on the first y axis: the render function's `yScale` is that axis's scale. A bar on another axis reads `baseline` in its own axis's units.

On a log y axis, 0 has no position, so a baseline the scale cannot place starts the bars at the plot edge on the domain-minimum side (the bottom, or the top when the y domain is inverted).

`top` and `bottom` [labels](#labels) do not move with the baseline: a `bottom` label stays at the plot bottom, and a `top` label sits just above the value end, so on a bar that ends below its baseline it falls inside the bar, as for negative values. `left` and `right` labels center on the bar between its value end and the baseline (or the plot edge, when the baseline is outside the plot). On `HorizontalBar`, all labels measure from the baseline.

### `lowerPoints`

The `lowerPoints` prop draws range (floating) bars. It takes a second `PointsArray` from the same chart, paired with `points` by index, and each bar spans from its `lowerPoints` value to its `points` value. The two may come in either order. The "top" `roundedCorners` go on the `points` end and the "bottom" ones on the `lowerPoints` end.

```tsx
<CartesianChart data={DATA} xKey="day" yKeys={["low", "high"]}>
  {({ points, chartBounds }) => (
    <Bar
      points={points.high}
      lowerPoints={points.low}
      chartBounds={chartBounds}
    />
  )}
</CartesianChart>
```

<LiveExample example={barRange} />

- A null on either side draws no bar and no label for that datum.
- `baseline` is ignored while `lowerPoints` is set.
- If the two arrays differ in length, a development warning is logged once and the data without a lower point draw nothing.
- Label formatters receive the lower value as `context.lowerValue`.
- Labels measure from the bar: a `bottom` label sits just above the bar's lower edge, inside the bar; `left`/`right` labels sit at its middle; a `top` label sits at the `points` end.

Bar groups do not take `lowerPoints`.

### `minBarLength`

The `minBarLength` prop takes a number of pixels (default `0`) and sets the shortest a bar is drawn, so small values, and zeros, stay visible and pressable. A bar shorter than this is drawn `minBarLength` long from its base ([`baseline`](#baseline), or the lower end of a range bar) toward its value's side; a zero goes toward larger values (up). Null values still draw nothing. Labels sit on the drawn end.

```tsx
<Bar points={points.y} chartBounds={chartBounds} minBarLength={3} />
```

### `labels`

The `labels` prop allows you to enable and customize the data label of the Bar component. The data label text is the Y-axis value associated with the Bar component.

- `position: "top" | "bottom" | "left" | "right"`: Defines where the label sits. `"top"` is just above the bar's value end, `"bottom"` is just above the plot bottom, and `"left"` and `"right"` are beside the bar, with the text centered on the bar's middle: halfway between the value end and the baseline (or the plot edge, when the baseline is outside the plot). Labels draw over the bars. A label can fall inside a bar (a `"bottom"` label on a bar that reaches the plot bottom, or a `"top"` label on a negative bar), so give it a `color` that contrasts with the bar.
- `font: SkFont | null`: Defines the font to use with the Skia `Text` component.
- `color?: Color`: Defines the color the data label should be (black when omitted).
- `formatLabel?: (value: MaybeNumber, context: BarLabelContext) => string`: Formats the data label text. `0` is passed through as a real value; `null` and `undefined` are passed to the formatter when present. The second argument says which bar the label belongs to:

  - `datumIndex`: the datum's index in `data`, also when the chart sorts by x (for points you build, its index in `points`);
  - `seriesIndex`: `0` on `Bar`; the child's order in a bar group;
  - `xValue`: the datum's `xKey` value (epoch milliseconds for a `Date` column);
  - `lowerValue`: on range bars only, the value at the lower end.

  A one-argument formatter works as before. `BarLabelConfig` and `BarLabelContext` are exported from `victory-native`.

  ```tsx
  labels={{
    position: "top",
    font,
    formatLabel: (value, { xValue }) => `${xValue}: ${value ?? "–"}`,
  }}
  ```

- `rotate?: number`: Rotates the data label in degrees around the label center. Omit it or pass `0` to keep the existing unrotated placement.

<LiveExample example={barLabels} gallery="weather/precipitation" hint="Pick a label position." />

### `children`

A `children` pass-thru that will be rendered inside of the Skia `Path` element, useful if you'd like to make e.g. a gradient path.

<LiveExample example={barGradient} />

### Paint properties

The `Bar` component will also pass the following [painting props](https://wcandillon.github.io/react-native-skia/v2/docs/paint/overview) down to the underlying `Path` component:

- `color`
- `blendMode`
- `opacity`
- `antiAlias`

**Gallery examples:** [Steps this week](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/steps-week.tsx), [Precipitation](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/precipitation.tsx), [Station entries](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/station-entries.tsx). See the [Gallery](../../gallery.md) for more.

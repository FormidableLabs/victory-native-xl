import horizontalBarChart from "@site/examples/guides/HorizontalBarChart.tsx?live";
import horizontalBarLabelPositions from "@site/examples/guides/HorizontalBarLabelPositions.tsx?live";

# Horizontal Bar Chart

This guide shows how to create horizontal bar charts with `CartesianChart` and the horizontal bar components.

Horizontal bars use the same data shape as vertical bars: `xKey` points at the category field and `yKeys` point at numeric value fields. The difference is `orientation="horizontal"`. In horizontal mode, categories render on the vertical axis and numeric values render on the horizontal axis.

## Basic Example

Revenue by channel, with negative values extending left from zero. The bars have a fixed `barWidth`, rounded outer corners, a gradient and value labels. The `yAxis` entry draws the category labels, and the `xAxis` draws the numeric value axis.

<LiveExample example={horizontalBarChart} height={360} gallery="city/commute-share" />

## Axis And Domain Rules

Horizontal charts intentionally keep the normal Victory Native data-key contract:

- `xKey` is still the category field in your data.
- `yKeys` are still the numeric value fields.
- `domain.x`, `viewport.x`, and `domainPadding.left/right` apply to the numeric value axis.
- `domainPadding.top/bottom` apply to vertical category spacing.
- Positive values extend right from zero and negative values extend left from zero.
- Categories are placed in row order, one step apart. When every x value is a number, the rows are sorted by x first. A missing row leaves no gap: with rows for x values 1, 2 and 4, the bar for 4 sits right after the bar for 2. To keep the gap, add a row for 3 with `null` values. A vertical chart places numeric x values by value, so there the gap stays.
- A row whose `yKeys` values are all `null` keeps its category's space and label. To show a category with no values, keep it as a data row with `null` values.
- On the category axis, `tickValues` (in a `yAxis` entry) are row positions counted from 0, in that order, not x values. With rows for 1, 2 and 4, `tickValues: [0, 2]` labels 1 and 4.

Use a domain that includes zero when you want a stable baseline for positive and negative values:

```tsx
<CartesianChart
  orientation="horizontal"
  data={data}
  xKey="category"
  yKeys={["revenue"]}
  domain={{ x: [-80, 160] }}
>
  {/* ... */}
</CartesianChart>
```

## Labels

`HorizontalBar` supports the same label shape as `Bar`:

<LiveExample
  example={horizontalBarLabelPositions}
  hint="Pick a label position."
/>

```tsx
<HorizontalBar
  points={points.revenue}
  chartBounds={chartBounds}
  labels={{
    font,
    color: "#262626",
    position: "right",
    formatLabel: (value) => (value == null ? "" : `${value}%`),
    rotate: 0,
  }}
/>
```

`formatLabel` gets the bar's value and a context with `datumIndex`, `seriesIndex` and `xValue` (the category). Label positions are screen-relative:

- `"top"` renders above the horizontal bar.
- `"bottom"` renders below the horizontal bar.
- `"left"` renders to the left of the rendered bar.
- `"right"` renders to the right of the rendered bar.

For dense charts or label-position demos, increase the relevant `domainPadding` so labels have room to render without clipping.

## Current Scope

Horizontal bar support covers single-series `HorizontalBar` charts, grouped `HorizontalBarGroup` charts, and stacked `HorizontalStackedBar` charts. Horizontal bar marks should be rendered inside `CartesianChart orientation="horizontal"`.

When using `chartPressState`, the state fields keep their data roles rather than their screen-axis roles. `state.x.value.value` is still the raw category from `xKey`, while `state.x.position.value` is that category's vertical screen position. `state.y[key].value.value` is still the numeric series value, while `state.y[key].position.value` is that value's horizontal screen position.

Horizontal mode is currently a bar-mark feature. Line, area, stacked area, and scatter marks do not automatically transpose in a horizontal chart. The value axis is linear by default; `xAxis.scale` sets another scale, such as `"log"`, for the value axis (see [scale types](../cartesian-chart.md#scale-types)). Bars start at 0 by default; set the `baseline` prop to start them at another value (see [`HorizontalBar`](../bar/horizontal-bar.md)). Multi-axis horizontal value charts and category viewport/windowing are later parity work.

## Migrating From Victory Web

Victory web supports horizontal bars by setting `horizontal` on bar-oriented components. Victory Native XL uses chart-level `orientation="horizontal"` plus explicit horizontal mark components:

```tsx
<CartesianChart orientation="horizontal" {...chartProps}>
  {({ points, chartBounds }) => (
    <HorizontalBar points={points.revenue} chartBounds={chartBounds} />
  )}
</CartesianChart>
```

Use `domain={{ x: [...] }}` for the numeric value domain in horizontal mode. For stacked horizontal bars, set the value domain to cover the cumulative positive and negative stack totals, not only the largest individual series value.

For API details, see the [bar overview](../bar/overview.md), [`HorizontalBar` component reference](../bar/horizontal-bar.md), [`HorizontalBarGroup` component reference](../bar/horizontal-bar-group.md), and [`HorizontalStackedBar` component reference](../bar/horizontal-stacked-bar.md).

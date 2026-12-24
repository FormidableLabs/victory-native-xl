import cartesianBasic from "@site/examples/cartesian/CartesianBasic.tsx?live";
import cartesianDomainPadding from "@site/examples/cartesian/CartesianDomainPadding.tsx?live";
import cartesianOrientation from "@site/examples/cartesian/CartesianOrientation.tsx?live";
import cartesianAxes from "@site/examples/cartesian/CartesianAxes.tsx?live";
import cartesianDualYAxis from "@site/examples/cartesian/CartesianDualYAxis.tsx?live";
import cartesianScales from "@site/examples/cartesian/CartesianScales.tsx?live";
import cartesianFrame from "@site/examples/cartesian/CartesianFrame.tsx?live";
import cartesianRenderOutside from "@site/examples/cartesian/CartesianRenderOutside.tsx?live";

# Cartesian Chart

The `CartesianChart` component is the core component of `victory-native`. Its core responsibilities are:

- accepting raw data that you'd eventually like to chart, as well as some configuration around charting (such as options for axes, etc.)
- transforming that raw data into a format that can be easily accessed and used for charting with other `victory-native` components.

## Example

The example below shows a basic use of the `CartesianChart`: it charts the `lowTmp` and `highTmp` fields of each day, draws the axes with a font, and renders a `Line` for each series from the `points` of the render function. Its `domainPadding` leaves room for the labels of the top and bottom ticks (see [Axis label and tick notes](#axis-label-and-tick-notes)).

<LiveExample example={cartesianBasic} gallery="weather/temperature-year" />

## Props

### `data` (required)

An array of objects to be used as data points for the chart. A readonly array works too. Rows written `as const` give literal x types, which a press state from `useChartPressState` does not match; with a `chartPressState`, type the rows instead (`const DATA: readonly Row[] = …`).

With numeric x, or x on a time scale whose values are all valid, the chart draws a copy sorted by x; it never changes `data`. Every index the chart takes or reports (`matchedIndex`, `select`, `initialSelectedIndex`, `onSelectionChange`, and a mark's `datumIndex`) is an index into `data`, in your order. The `points` in the render function are in x order.

### `xKey` (required)

A `string` value indicating the _key_ of each `data[number]` object to be used on the independent (x) axis for charting. E.g. `"day"` if you want to use the `"day"` field of the data points for the x-axis.

:::info
The `xKey` prop must be a key for a field that has a `number`, `string` or `Date` type. A `Date` crosses to the UI thread as its epoch milliseconds; see [Time scales](#time-scales).
:::

### `yKeys` (required)

A `string[]` array of string indicating the _keys_ of each `data[number]` object to be used on the dependent (y) axis for charting. E.g. `yKeys={["lowTmp", "highTmp"]}` if you want to chart both high and low temperatures on the y-axis and those values have keys of `lowTmp` and `highTmp` respectively. A readonly array, such as a constant written `as const`, works too.

This prop accepts an _array_ of strings because the `CartesianChart` supports multiple ranges (e.g. plotting both high and low temperatures), and the `CartesianChart` component needs to know about all of the slices of the dataset you plan to plot (to e.g. determine the total range of the chart).

:::info
The `yKeys` prop must be keys for fields that have `number` values. That is, only `number`s can be used as dependent values for charting purposes.
:::

### `children` (required)

The `children` prop is a render function whose sole argument is an object that exposes transformed data for you to use in your drawing operations. For example, the `children` render function's argument has a `points` field that exposes a version of your input data that's transformed to be plotted on the Canvas (see [the Example section](#example) above for an example of this).

**See the [Render Function Fields](#render-function-fields) section for an outline of all of the available fields on the render function argument.**

The `children` function will render its Skia elements inside of [a clipping group](https://wcandillon.github.io/react-native-skia/v2/docs/group/#clipping-operations) that sit inside of the bounds of the charts axes, so that your charting elements do not overflow outside of your axes.

### `padding`

A `number` or an object of shape `{ left?: number; right?: number; top?: number; bottom?: number; }` that sets the space between the outer bounds of the Skia canvas and the chart, axes included. A side you leave out is `0`.

For example, passing `padding={{ left: 20, bottom: 20 }}` will add 20 Density Independent Pixels (DIPs) of space to the bottom and left of the chart, but have the chart "bleed" to the right and top. Passing `padding={20}` will add 20 DIPs of space to all sides. The [`domainPadding` example](#domainpadding) compares `padding`, `domainPadding` and `domain`.

### `domain`

An object of shape `{ x?: [number | Date] | [number | Date, number | Date]; y?: [number] | [number, number] }` that can be specified to control the upper and lower bounds of each axis. Without it, each axis spans its data; on y, the ends taken from the data are rounded to nice values.

For example, passing `domain={{y: [-10, 100]}}` will result in a y-axis with a lower bound of `-10` and an upper bound of `100`. For `domain={{x: [1, 4]}}`, will result in an x-axis contained within those bounds. On x, a `Date` is taken as its epoch milliseconds.

A bound you give is used exactly. On y, each end comes from `domain.y`, then the axis's `yAxis[i].domain`, then the extent of its `tickValues`, then the data; only an end taken from the data is rounded to a nice value. For example, `domain={{ y: [0] }}` keeps `0` as the lower bound and rounds the upper bound up from the data's maximum.

### `viewport`

An object of shape `{ x?: [number | Date, number | Date]; y?: [number, number] }` that controls the visible range of the chart. Unlike `domain` which sets the absolute bounds of the data, `viewport` determines what portion of the data is currently visible in the chart window.

For example, if your data spans from 0-100 on the x-axis, setting `viewport={{ x: [25, 75] }}` will zoom the chart to show only the data between x=25 and x=75. This is particularly useful for implementing features like:

- Initial zoom level
- Programmatically controlling the visible range
- Creating preset view windows for different data ranges

A bar's default width does not follow the viewport: see [`barCount`](./bar/bar.md#barcount) for many bars under a narrow window.

The viewport can be combined with `transformState` to allow pan and zoom from that window. The viewport does not limit the pan: use [`transformConfig.panBounds`](../pan-zoom.mdx#pan-bounds-and-zoom-limits) for that.

The chart frames and ticks the window a viewport shows. The [`frame`](#frame) is drawn around the plot, and built-in y labels show only for ticks inside it. Each axis with a viewport generates its ticks over the visible window rather than the whole domain, so a year of daily data under a 7-day `viewport.x` draws day labels, and the label space an axis reserves is measured from the ticks it draws. Explicit `tickValues` are used as given.

#### Streaming data

To follow a series that grows over time, use
[`useChartFollowState`](../pan-zoom.mdx#streaming-data). It moves the view on
the UI thread on every frame, so the chart scrolls smoothly. Do not slide
`viewport.x` with the data: each new sample then moves the view a whole step
at once, and the chart jumps.

- Points outside the window are clipped. Drop data you no longer need, so each update stays cheap.
- The y domain still spans all the data. Set `domain.y` or `viewport.y` to a fixed range, so new data does not rescale y.
- Leave `animate` off on a streaming `Line`. New data changes which point is at each index, so the line would morph sideways.

### `domainPadding`

A `number` or an object of shape `{ left?: number; right?: number; top?: number; bottom?: number; }` that sets the space between the edges of the _plot area_ (inside the axes) and where chart elements are plotted.

For example, passing `domainPadding={{ left: 20, right: 20 }}` will add 20 DIPs of space between the edges of the chart and where the line/bar/area graph will start.

The padding is exact, with or without a `viewport`: the ends of the x domain sit exactly `left` and `right` DIPs inside the plot. On y, the ends of a domain taken from the data are first rounded to nice values, and the padding is added outside them. `chartBounds` include the padding. Padding wider than the plot is scaled down so the data meets at one point, and negative padding counts as 0.

The example below compares the three props. The frame marks the plot area. `domain={{ y: [0, 100] }}` sets the y bounds, `domainPadding={24}` moves the data in from the plot edges, so the end points are whole, and `padding={24}` moves the whole chart, axes included, in from the canvas edges. A tick on the bottom plot edge draws no label, and neither does one on the top edge when the plot touches the top of the canvas ([why](#axis-label-and-tick-notes)).

<LiveExample
  example={cartesianDomainPadding}
  hint="Pick a prop and watch where the data and the axes move."
/>

### `categoryLayout`

`"point"` (the default) or `"band"`. It sets how values sit along the `xKey` axis, which is the category axis on screen y for a horizontal chart.

- `"point"` places the first and last values on the plot edges, so bars drawn there are cut in half unless `domainPadding` makes room.
- `"band"` gives each value a band one step wide and places the value at its center, so the bars at the ends are whole.

```tsx
<CartesianChart
  data={data}
  xKey="month"
  yKeys={["revenue"]}
  categoryLayout="band"
  xAxis={{ font }}
  yAxis={[{ font }]}
>
  {({ points, chartBounds }) => (
    <Bar points={points.revenue} chartBounds={chartBounds} innerPadding={0.3} />
  )}
</CartesianChart>
```

#### Band layout

- **The step.** On a categorical axis (string x values) the step is one category. On a numeric, `"time"` or `"utc"` axis it is the smallest gap between distinct x values, so data with a missing day still steps by one day. The category axis of a horizontal chart is always categorical. Each domain end the chart derives, from the data or from `tickValues`, widens by half a step; an end you give in `domain.x` is kept as given. A single value keeps the point-mode domain, and its band is the whole plot.
- **Bar-like marks fill the band.** `Bar`, `StackedBar`, `HorizontalBar`, `HorizontalStackedBar`, their path hooks and `useBarWidth` take `(1 - innerPadding)` of the step. `BarGroup` and `HorizontalBarGroup` take `(1 - betweenGroupPadding)` of it as the group slot. `Candlestick` takes `candleRatio` of it.
- **Precedence.** An explicit `barWidth` (or `candleWidth`) wins, then `barCount` (or `candleCount`), then the band. On `BarGroup` and `HorizontalBarGroup`, `barCount` does not override the band: the group slot stays `(1 - betweenGroupPadding)` of the step, and `barCount` only sets how many bar widths that slot is divided into. `getBarWidth` is a plain function with no access to the chart, so it keeps measuring point layout; use `useBarWidth` inside the chart to match the drawn bars.
- **Zoom and pan.** The step is measured from the final scale, so a static `viewport` zoom widens the bands. With `transformConfig.panBounds: "data"`, panning reaches the outer edges of the end bands.
- **Other marks.** Lines, areas and scatter points sit at the band centers, so they line up with the bars in a combined chart.
- **Log and factory x axes** have no uniform step. They keep point layout, and the chart logs one development warning.

### `orientation`

`"vertical"` (the default) or `"horizontal"`. A horizontal chart puts the `xKey` categories on the vertical screen axis and the `yKeys` values on the horizontal screen axis. The data stays the same; draw it with the horizontal bar marks: [`HorizontalBar`](./bar/horizontal-bar.md), [`HorizontalBarGroup`](./bar/horizontal-bar-group.md) and [`HorizontalStackedBar`](./bar/horizontal-stacked-bar.md). Lines, areas and scatter points do not transpose.

The axis props follow the screen: on a horizontal chart, `xAxis` and `domain.x` configure the value axis, and `yAxis` and `domainPadding.top` / `bottom` the category axis. See the [horizontal bar chart guide](./guides/horizontal-bar-chart.md).

<LiveExample
  example={cartesianOrientation}
  hint="Switch between vertical and horizontal."
  gallery="city/commute-share"
/>

### `axisOptions` <i>deprecated</i>

:::warning
While the `axisOptions` prop is still supported, it is deprecated in favor of the `xAxis` and `yAxis` and `frame` props. The `axisOptions` prop may be removed in a future release.
:::

The `axisOptions` is an optional prop allows you to configure the axes and grid of the chart. If it is not present then the chart will not render any axes or grid. It is an object of the following **optional** properties:

|      Property       | Type                                                                                                                               | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| :-----------------: | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|     **`font`**      | <pre>SkFont &#124; null</pre>                                                                                                      | Defines the font to be used for axis labels. If not provided, then no labels will be rendered. This font object is typically returned from Skia's `useFont` hook.                                                                                                                                                                                                                                                                                                                         |
|   **`tickCount`**   | <pre>number &#124; \{<br /> x: number; <br /> y: number;<br />\}</pre>                                                             | Defines the number of ticks to be rendered on both axes, or if provided an object, specific to x and y. Defaults to 5, or to the length of `tickValues` when given. A categorical x axis without either fits its labels, as for [`xAxis.tickCount`](#xaxis). <br /><br />Note: This is an approximation; the scale may return more or fewer values depending on the domain, padding, and axis labels.                                                                                     |
|  **`tickValues`**   | <pre>[number] &#124; \{<br /> x: [number]; <br /> y: [number];<br />\}</pre>                                                       | Defines the explicit set of numeric tick values to be rendered on both axes, or if provided an object, specific to x and y. The tickValues prop is used to specify the values of each tick, so we only accept numeric values. Use the `formatXLabel` or `formatYLabel` options to customize how the ticks should be labeled. A readonly array works too. <br /><br />Note: every value is drawn unless you set `tickCount`. A lower `tickCount` downsamples the array to that many ticks. |
|   **`lineColor`**   | <pre>string &#124; \{<br /> grid: string &#124; \{<br /> x: string;<br /> y: string;<br /> \};<br /> frame: string;<br />\}</pre>  | Defines the color of the grid and axis lines. It can either apply to both or be customized to each. It will default to `black` if none is provided.                                                                                                                                                                                                                                                                                                                                       |
|   **`lineWidth`**   | <pre>number &#124; \{<br /> grid: number &#124; \{<br /> x: number;<br /> y: number;<br /> \}; <br /> frame: number;<br />\}</pre> | Defines the width of the grid and axis lines. It can either apply to both or be customized to each. It will default to `Stylesheet.hairlineWidth` if none is provided. A value of `0` will disable the line rendering.                                                                                                                                                                                                                                                                    |
|  **`labelColor`**   | <pre>string &#124; \{<br /> x: string;<br /> y: string;<br />\}</pre>                                                              | Defines the color of the axis labels. It can either apply to both or be customized to each. It will default to `black` if none is provided.                                                                                                                                                                                                                                                                                                                                               |
|  **`labelOffset`**  | <pre>number &#124; \{<br /> x: number;<br /> y: number;<br />\}</pre>                                                              | Defines the offset of the axis labels. It can either apply to both or be customized to each. It defaults to `{ x: 2, y: 4 }` if none is provided.                                                                                                                                                                                                                                                                                                                                         |
| **`labelPosition`** | <pre>AxisLabelPosition &#124; \{<br /> x: AxisLabelPosition;<br /> y: AxisLabelPosition;<br />\}</pre>                             | Defines the position of the axis labels. It can either apply to both or be customized to each. It will default to `outset` if none is provided.<br /><br />&#9432; **`AxisLabelPosition`** is a string union: <code>'inset' &#124; 'outset'</code>.                                                                                                                                                                                                                                       |
|   **`axisSide`**    | <pre>\{<br /> x: XAxisSide;<br /> y: YAxisSide;<br />\}</pre>                                                                      | Defines the side of the chart that the `x` and `y` axis is rendered on. It will default to `left` and `bottom` if none is provided. <br /><br />&#9432; **`XAxisSide`** is a string union: <code>'top' &#124; 'bottom'</code>.<br/>&#9432; **`YAxisSide`** is a string union: <code>'left' &#124; 'right'</code>                                                                                                                                                                          |
| **`formatXLabel`**  | <pre>(label: T[XK]) => string</pre>                                                                                                | Defines a function provide customization for formatting the x-axis labels. It will default to just returning the value as a string if no function is provided.                                                                                                                                                                                                                                                                                                                            |
| **`formatYLabel`**  | <pre>(label: T[YK]) => string</pre>                                                                                                | Defines a function provide customization for formatting the y-axis labels. It will default to just returning the value as a string if no function is provided.                                                                                                                                                                                                                                                                                                                            |

### `xAxis`

The `xAxis` is an optional prop that configures the X axis of the chart. If it is not present, the chart renders no X axis. It is an object of the following properties. Its `tickValues` can be a readonly array.

The example below sets a `title` on each axis and formats the y labels with `formatYLabel`. Change the y `tickCount` to see how many ticks the axis draws. The x axis has string values and no `tickCount`, so it fits as many month labels as there is room for.

<LiveExample example={cartesianAxes} hint="Pick a tick count for the y axis." />

|       Property        | Type                                                                                                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :-------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|      **`font`**       | <pre>SkFont &#124; null</pre>                                                                                                                                        | Defines the font to be used for X axis labels. If not provided, then no labels will be rendered. This font object is typically returned from Skia's `useFont` hook.                                                                                                                                                                                                                                                                                                                                                            |
|    **`tickCount`**    | <pre>number</pre>                                                                                                                                                    | Defines the number of ticks to be rendered on the X axis. Defaults to 5, or to the length of `tickValues` when given. On a vertical chart with non-numeric x values (strings, or `Date`s without a time scale), a `font` or `labelRenderer`, and neither `tickCount` nor `tickValues`, the axis draws every category label when all fit, otherwise every Nth category from the first. <br /><br />Note: This is an approximation; the scale may return more or fewer values depending on the domain, padding, and axis labels. |
|      **`scale`**      | <pre>'linear' &#124; 'log' &#124; 'time' &#124; 'utc' &#124;<br />ChartScaleFactory</pre>                                                                            | Defines the X axis scale type (`XAxisScaleType`). It will default to `'linear'` (or `axisOptions.axisScales.xAxisScale` if given). `'time'` and `'utc'` place `Date` or epoch-ms x values by time; see [Time scales](#time-scales). On a horizontal chart it sets the value axis, and `'time'` / `'utc'` are ignored. A factory such as `() => scaleSqrt()` sets any continuous d3 scale; see [Custom scales](#custom-scales).                                                                                                 |
|   **`tickValues`**    | <pre>[number &#124; Date]</pre>                                                                                                                                      | Defines the explicit set of tick values to be rendered on the X axis, in x data units; a `Date` is taken as its epoch milliseconds. Use the `formatXLabel` option to customize how the ticks should be labeled. <br /><br />Note: every value is drawn unless you set `tickCount`. A lower `tickCount` downsamples the array to that many ticks.                                                                                                                                                                               |
|    **`lineColor`**    | <pre>Color (RN Skia Color)</pre>                                                                                                                                     | Defines the color of the X axis lines. It will default to `hsla(0, 0%, 0%, 0.25)` if none is provided.                                                                                                                                                                                                                                                                                                                                                                                                                         |
|    **`lineWidth`**    | <pre>number</pre>                                                                                                                                                    | Defines the width of the X axis lines. It will default to `Stylesheet.hairlineWidth` if none is provided. A value of `0` will disable the line rendering.                                                                                                                                                                                                                                                                                                                                                                      |
|   **`labelColor`**    | <pre>string</pre>                                                                                                                                                    | Defines the color of the X axis label. It will default to `#000000 (black)` if none is provided.                                                                                                                                                                                                                                                                                                                                                                                                                               |
|   **`labelOffset`**   | <pre>number</pre>                                                                                                                                                    | Defines the offset of the axis label. It will default to `2` if none is provided.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
|  **`labelPosition`**  | <pre>AxisLabelPosition;</pre>                                                                                                                                        | Defines the position of the x-axis labels. It will default to `outset` if none is provided.<br /><br />&#9432; **`AxisLabelPosition`** is a string union: <code>'inset' &#124; 'outset'</code>.                                                                                                                                                                                                                                                                                                                                |
|   **`labelRotate`**   | <pre>number;</pre>                                                                                                                                                   | Defines the angle of rotation for the X axis labels. It will default to 0. Note: The origin of rotation defaults to the center of the label.                                                                                                                                                                                                                                                                                                                                                                                   |
|      **`title`**      | <pre>\{ text: string;<br />font?: SkFont &#124; null;<br />color?: string;<br />position?: 'start' &#124; 'center' &#124; 'end';<br />offset?: number;<br />\}</pre> | Defines an optional X-axis title. The title uses its own `font` when provided, otherwise it uses the axis `font`. `position` controls title alignment along the axis and defaults to `center`; `offset` controls the gap from outset labels or the chart edge and defaults to `4`; `color` defaults to the axis `labelColor`.                                                                                                                                                                                                  |
|    **`axisSide`**     | <pre>XAxisSide</pre>                                                                                                                                                 | Defines the side of the chart that the `X` axis is rendered on. It will default to `bottom` if none is provided. <br /><br />&#9432; **`XAxisSide`** is a string union: <code>'top' &#124; 'bottom'</code>.<br/>                                                                                                                                                                                                                                                                                                               |
|  **`formatXLabel`**   | <pre>(label: T[XK]) => string</pre>                                                                                                                                  | A function that formats the X axis labels. It defaults to `String(label)`, or to the time format on a [time scale](#time-scales).                                                                                                                                                                                                                                                                                                                                                                                              |
|  **`labelRenderer`**  | <pre>AxisLabelRenderer&lt;T[XK]&gt;</pre>                                                                                                                            | Defines an optional measurement-aware custom renderer for X-axis tick labels. `formatXLabel` still produces the `text` value first; the renderer receives that formatted text plus the raw typed tick value. In horizontal charts, the X axis is the numeric value axis, so the renderer receives number values.                                                                                                                                                                                                               |
| **`linePathEffect`**  | <pre>`DashPathEffect`</pre>                                                                                                                                          | Currently accepts the `<DashPathEffect />` from `react-native-skia` so one can add dashes to their axis lines. In the future this prop may accept other line path effects as well.                                                                                                                                                                                                                                                                                                                                             |
| **`enableRescaling`** | <pre>boolean</pre>                                                                                                                                                   | When `true`, allows the axis ticks to be rescaled during pan/zoom transformations. When `false`, the ticks will remain fixed at their initial values regardless of zoom level. Defaults to `false`.                                                                                                                                                                                                                                                                                                                            |
|   **`tickLength`**    | <pre>number</pre>                                                                                                                                                    | Defines the length of the tick mark drawn at each X axis tick, in pixels. It will default to `0` (no tick marks). See [Tick marks](#tick-marks).                                                                                                                                                                                                                                                                                                                                                                               |
|  **`tickPosition`**   | <pre>'outset' &#124; 'inset' &#124; 'cross'</pre>                                                                                                                    | Defines where tick marks sit on the axis line: away from the plot, into the plot, or centered across the line. It will default to `'outset'`.                                                                                                                                                                                                                                                                                                                                                                                  |
|    **`tickWidth`**    | <pre>number</pre>                                                                                                                                                    | Defines the stroke width of the tick marks. It will default to `1`; `0` hides them.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|    **`tickColor`**    | <pre>Color (RN Skia Color)</pre>                                                                                                                                     | Defines the color of the tick marks. It will default to `lineColor`.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### `yAxis`

The `yAxis` is an optional prop that configures the **Y axes** of the chart. If it is not present, or is an empty array, the chart renders no Y axis. To render multiple Y axes, pass in multiple Y axis objects to the array, each with its `yKeys`. On a vertical chart, the last entry whose `yKeys` lists a key places that key: its `points` pixels and the 0 of its bars come from that axis. It is an array of objects with the following properties. The array, and the `yKeys`, `tickValues` and `domain` in each entry, can be readonly, so a config written `as const` works.

The example below has two Y axes: temperature on the left and humidity on the right (`axisSide: "right"`). The second axis has no `tickValues`, so it labels the grid lines of the first axis in its own units (see [Axis label and tick notes](#axis-label-and-tick-notes)).

<LiveExample example={cartesianDualYAxis} gallery="weather/humidity-temperature" />

|        Property         | Type                                                                                                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :---------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`yKeys` (optional)**  | <pre>YK[]</pre>                                                                                                                                                      | A `string[]` array of strings indicating the _keys_ of each `data[number]` object to be used on the dependent (y) axis for charting. Each yAxis object needs to specify which Y data keys it corresponds to. If only one object is passed, then this defaults to the existing yKeys and so remains optional, but you must specify it if you want to have multiple y axes, since the axis must know which data it corresponds to! |
|       **`font`**        | <pre>SkFont &#124; null</pre>                                                                                                                                        | Defines the font to be used for Y axis labels. If not provided, then no labels will be rendered. This font object is typically returned from Skia's `useFont` hook.                                                                                                                                                                                                                                                              |
|     **`tickCount`**     | <pre>number</pre>                                                                                                                                                    | Defines the number of ticks to be rendered on the Y axis. Defaults to 5, or to the length of `tickValues` when given. <br /><br />Note: This is an approximation; the scale may return more or fewer values depending on the domain, padding, and axis labels.                                                                                                                                                                   |
|    **`tickValues`**     | <pre>[number]</pre>                                                                                                                                                  | Defines the explicit set of numeric tick values to be rendered on the Y axis. On a horizontal chart they are row positions, not x values ([guide](./guides/horizontal-bar-chart.md#axis-and-domain-rules)). Use the `formatYLabel` option to customize how the ticks should be labeled. <br /><br />Note: every value is drawn unless you set `tickCount`. A lower `tickCount` downsamples the array to that many ticks.         |
|       **`scale`**       | <pre>'linear' &#124; 'log' &#124;<br />ChartScaleFactory</pre>                                                                                                       | Defines this Y axis's scale type. It will default to `'linear'` (or `axisOptions.axisScales.yAxisScale` if given), so one axis can be log while another stays linear. A factory such as `() => scaleSqrt()` sets any continuous d3 scale; see [Custom scales](#custom-scales). Ignored on the category axis of a horizontal chart.                                                                                               |
|     **`lineColor`**     | <pre>Color (RN Skia Color)</pre>                                                                                                                                     | Defines the color of the Y axis grid lines. It will default to `hsla(0, 0%, 0%, 0.25)` if none is provided.                                                                                                                                                                                                                                                                                                                      |
|     **`lineWidth`**     | <pre>number</pre>                                                                                                                                                    | Defines the width of the Y axis lines. It will default to `Stylesheet.hairlineWidth` if none is provided. A value of `0` will disable the line rendering.                                                                                                                                                                                                                                                                        |
|    **`labelColor`**     | <pre>string</pre>                                                                                                                                                    | Defines the color of the Y axis label. It will default to `#000000 (black)` if none is provided.                                                                                                                                                                                                                                                                                                                                 |
|    **`labelOffset`**    | <pre>number</pre>                                                                                                                                                    | Defines the offset of the axis label. It will default to `4` if none is provided.                                                                                                                                                                                                                                                                                                                                                |
|   **`labelPosition`**   | <pre>AxisLabelPosition;</pre>                                                                                                                                        | Defines the position of the Y-axis labels. It will default to `outset` if none is provided.<br /><br />&#9432; **`AxisLabelPosition`** is a string union: <code>'inset' &#124; 'outset'</code>.                                                                                                                                                                                                                                  |
|       **`title`**       | <pre>\{ text: string;<br />font?: SkFont &#124; null;<br />color?: string;<br />position?: 'start' &#124; 'center' &#124; 'end';<br />offset?: number;<br />\}</pre> | Defines an optional Y-axis title. The title uses its own `font` when provided, otherwise it uses the axis `font`. `position` controls title alignment along the axis and defaults to `center`; `offset` controls the gap from outset labels or the chart edge and defaults to `4`; `color` defaults to the axis `labelColor`.                                                                                                    |
|     **`axisSide`**      | <pre>YAxisSide</pre>                                                                                                                                                 | Defines the side of the chart that the `Y` axis is rendered on. It will default to `left` if none is provided. <br /><br />&#9432; **`YAxisSide`** is a string union: <code>'left' &#124; 'right'</code>.<br/>                                                                                                                                                                                                                   |
|   **`formatYLabel`**    | <pre>(label: T[YK]) => string</pre>                                                                                                                                  | A function that formats the Y axis labels. It defaults to `String(label)`.                                                                                                                                                                                                                                                                                                                                                       |
|   **`labelRenderer`**   | <pre>AxisLabelRenderer&lt;T[YK]&gt;</pre>                                                                                                                            | Defines an optional measurement-aware custom renderer for Y-axis tick labels. `formatYLabel` still produces the `text` value first; the renderer receives that formatted text plus the raw typed tick value. In horizontal charts, the Y axis is the category axis, so the renderer receives `xKey` values.                                                                                                                      |
| **`domain` (optional)** | <pre>[number] &#124; [number, number]</pre>                                                                                                                          | Defines the domain for the Y-axis that can be specified to control the upper and lower bounds of the Y-axis. It defaults to the min and max of the range. A bound given here (or by `tickValues`) is used exactly; `domain.y` on the chart wins over it.                                                                                                                                                                         |
|  **`linePathEffect`**   | <pre>`DashPathEffect`</pre>                                                                                                                                          | Currently accepts the `<DashPathEffect />` from `react-native-skia` so one can add dashes to their axis lines. In the future this prop may accept other line path effects as well.                                                                                                                                                                                                                                               |
|  **`enableRescaling`**  | <pre>boolean</pre>                                                                                                                                                   | When `true`, allows the axis ticks to be rescaled during pan/zoom transformations. When `false`, the ticks will remain fixed at their initial values regardless of zoom level. Defaults to `false`.                                                                                                                                                                                                                              |
|    **`tickLength`**     | <pre>number</pre>                                                                                                                                                    | Defines the length of the tick mark drawn at each Y axis tick, in pixels. It will default to `0` (no tick marks). See [Tick marks](#tick-marks).                                                                                                                                                                                                                                                                                 |
|   **`tickPosition`**    | <pre>'outset' &#124; 'inset' &#124; 'cross'</pre>                                                                                                                    | Defines where tick marks sit on the axis line: away from the plot, into the plot, or centered across the line. It will default to `'outset'`.                                                                                                                                                                                                                                                                                    |
|     **`tickWidth`**     | <pre>number</pre>                                                                                                                                                    | Defines the stroke width of the tick marks. It will default to `1`; `0` hides them.                                                                                                                                                                                                                                                                                                                                              |
|     **`tickColor`**     | <pre>Color (RN Skia Color)</pre>                                                                                                                                     | Defines the color of the tick marks. It will default to `lineColor`.                                                                                                                                                                                                                                                                                                                                                             |
|    **`labelWidth`**     | <pre>number</pre>                                                                                                                                                    | Defines a fixed width for the outset label column. The axis reserves this width, its label offset and its tick marks even when it has no labels, so charts with the same settings share a plot edge. Labels wider than this overflow away from the plot. It has no effect on inset labels. See [Aligning charts](#aligning-charts).                                                                                              |

#### Custom axis label renderers

Use `labelRenderer` when a tick label needs non-text Skia nodes, images, Paragraph text, badges, or other content that must reserve chart space before render. The `measure` function is required so Victory Native can compute chart bounds before points, gestures, and labels are rendered.

```ts
type AxisLabelRenderer<Label> = {
  measure: (args: {
    axis: "x" | "y";
    orientation: "vertical" | "horizontal";
    value: Label;
    text: string;
    index: number;
  }) => { width: number; height: number };
  render: (args: {
    axis: "x" | "y";
    orientation: "vertical" | "horizontal";
    value: Label;
    text: string;
    index: number;
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    lineHeight: number;
    color: string;
    canFitContent: boolean;
    chartBounds: ChartBounds;
    rotation?: number;
    origin?: SkPoint;
  }) => React.ReactNode;
};
```

`canFitContent` says whether the label fits where it is rendered: an x label's tick is inside the plot, and a y label's box is. It is computed when the axis renders, not on every frame. While the chart pans or zooms, labels follow the view on the UI thread and render again only when the axes need a new set of ticks, so a custom label hides once it leaves the range where it fits, as built-in y labels on a vertical chart do. A y label that did not fit when it rendered (`canFitContent` was `false` and your renderer drew it anyway) shows while its tick is inside the plot, so at rest a chart with a transform shows the same labels as one without.

For multilingual or CJK text, use `createParagraphLabelRenderer` to create a renderer backed by Skia Paragraph. The helper is opt-in and does not bundle fonts; pass a `typefaceFontProvider` from Skia font loading when the labels need custom font families.

```ts
const labelRenderer = createParagraphLabelRenderer<string>({
  textStyle: {
    fontFamilies: ["Noto Sans CJK"],
    fontSize: 12,
  },
  typefaceFontProvider,
  maxWidth: 72,
});
```

### Axis label and tick notes

Axis label formatters may return newline-delimited strings, such as `"Jan\n2024"`, to render multiline labels. Layout measurement reserves space using the widest line and total line height.

Returning an empty string from `formatXLabel` or `formatYLabel` intentionally hides that label. Hidden labels do not reserve fallback label space or label offset space.

On a vertical chart, a built-in y label is hidden when its baseline would fall below the plot. The baseline sits about a third of the font size below its tick, so a tick at the bottom edge, such as `0` on a chart whose y domain starts at 0, draws its grid line but no label. To show that label, lift the domain off the edge with `domainPadding={{ bottom: 8 }}` (for a 12-point font; use a little more than a third of the font size). A built-in y label is also hidden when its baseline would sit less than one font size below the top of the canvas. With the x axis at the bottom and no top `padding` or `domainPadding`, the tick on the top edge of the plot is at the top of the canvas, so it draws no label; `domainPadding={{ top: 12 }}` shows it for a 12-point font. On a horizontal chart, a built-in category label shows while its category is inside the plot, and it stays inside the plot at the top and bottom edges, as x labels do. If that brings an edge label within 4 px of the next label, it is hidden.

On a vertical chart with non-numeric x values (strings, or `Date`s without a time scale), a `font` or `labelRenderer`, and no x `tickCount` or `tickValues`, the x axis fits its category labels. It measures every label and draws as many as fit at an even stride: every category when they all fit, otherwise every Nth category counted from the first (the 1st, the 1+Nth, …), with the smallest N that keeps them 4 px apart. Because the count runs from the first category, the last can be unlabelled. Each label is centered on its category and kept inside the plot. Rotated labels pack by their rotated size. Under `viewport.x`, N depends only on how many categories the plot shows, so a pan keeps the same categories labelled. A label pushed inside the plot at either end is hidden when it would come within 4 px of its neighbour, and so is the next label while it is also pushed inside and too close. During a live pan or zoom only the label hides: its grid line and tick mark stay. On a still `viewport.x` chart without a `transformState`, the tick is dropped with its grid line and tick mark, and the render-function `xTicks` leave it out. A live zoom labels a multiple of N. Without `viewport.x`, N is fitted to the plot as drawn; under pan and zoom without `viewport.x`, the labels move with the plot, so a zoom out below 1× can make them overlap. Set `transformConfig.zoomLimits.x.min: 1` to prevent that. Set `tickCount` to choose the count yourself. Explicit `tickValues` are all drawn unless you set `tickCount`; a lower `tickCount` downsamples them to that many ticks. Passing `tickCount={0}` renders no ticks or tick labels, including when explicit `tickValues` are provided.

With several `yAxis` entries, an entry after the first that has no `tickValues` draws the first axis's ticks at the same heights, mapped to its own scale, so both axes share grid lines; its label column is sized for those labels. Round values apply when both axes are linear, the first axis's ticks are evenly spaced, and nothing fixes the later axis's domain (`yAxis[i].domain`, `domain.y` or a y `viewport`). The later axis then takes a domain that puts round values at those heights. They step by 1, 2 or 5 times a power of 10, and its data stays inside the plot. Under zoom the values stay evenly stepped but may be finer, such as 2.5. Otherwise the values are the first axis's ticks read through the later axis's own scale, and may not be round. `tickCount: 0` on any entry, a later one included, hides its tick labels and tick marks.

Two or more `yAxis` entries on the same side stack outward: the first sits next to the plot, and each further one sits beyond it. Inset axes (`labelPosition: "inset"`) on the same side do not stack, so their labels overlap inside the plot; put them on opposite sides. The tick marks of an outer stacked axis with `tickPosition: "inset"` or `"cross"` reach into the label column of the axis inside it.

The chart compares `xAxis`, `yAxis`, `frame`, `axisOptions`, `yKeys`, `padding`, `domainPadding`, `domain`, `viewport` and `transformConfig.panBounds` and `zoomLimits` by value, so inline objects and arrays do not rebuild the scales on each render (except an inline `axisOptions` that holds `axisScales`; use `xAxis.scale` and `yAxis[i].scale` instead). To change one of these props, pass a new object or array: the chart does not see one changed in place. Functions, fonts and `data` compare by identity: an inline callback such as `xAxis={{ font, formatXLabel: (v) => String(v) }}` or an inline `data` array runs the chart's data transform again on every render. For a chart that re-renders often, define them outside the component or wrap them in `useCallback` or `useMemo`.

### Tick marks

Set `tickLength` on `xAxis` or a `yAxis` entry to draw a short mark at each tick. Tick marks are separate from the grid lines: they keep drawing with `lineWidth: 0`, they ignore `linePathEffect`, and they use `tickColor` and `tickWidth` for their stroke.

```tsx
<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  xAxis={{ font, tickLength: 6 }}
  yAxis={[{ font, lineWidth: 0, tickLength: 6, tickPosition: "cross" }]}
>
  {/* ... */}
</CartesianChart>
```

- `tickPosition: "outset"` ticks point away from the plot. The axis reserves their length, and outset labels move out by it.
- `tickPosition: "inset"` ticks point into the plot. Inset labels move in by their length so they do not overlap the ticks.
- `tickPosition: "cross"` ticks are centered on the axis line: the axis reserves half, outset labels move out by that half, and inset labels move in by the other half.

A tick mark is drawn for every tick, even when its label is empty or hidden. Ticks are drawn outside the plot clip and only while the tick is within the plot, so under pan and zoom they follow the labels and hide past the plot edges. `tickCount: 0` draws none.

### Scale types

Each axis sets its own scale type: `xAxis.scale` and `scale` on each `yAxis` entry. A y axis is `"linear"` (the default) or `"log"`; the x axis also takes `"time"` and `"utc"` ([Time scales](#time-scales)). Any axis can also take a factory for another continuous d3 scale ([Custom scales](#custom-scales)).

The example below charts users that grow from 120 to 160,000 in a year. On a linear axis the first half of the year lies flat along the bottom; on a log axis each tenfold step takes the same height.

<LiveExample example={cartesianScales} hint="Switch the y axis between linear and log." />

```tsx
<CartesianChart
  data={data}
  xKey="day"
  yKeys={["price", "volume"]}
  yAxis={[
    { yKeys: ["price"], font },
    { yKeys: ["volume"], font, scale: "log", axisSide: "right" },
  ]}
>
  {/* ... */}
</CartesianChart>
```

Ticks the chart generates on a log axis are thinned the way d3 labels them: a tick that the scale's own `tickFormat(count)` leaves unlabeled is dropped, so `[1, 1024]` draws 1, 10, 100 and 1000 instead of every subdivision. If thinning would leave fewer than two ticks, none are dropped. This applies to the `"log"` preset and to factories whose scale has a `tickFormat`. For minor grid lines on a log axis, pass `tickValues`.

A log axis places a domain whose ends are both positive or both negative. When an end of its domain (from the data, `domain` or `tickValues`) or of its `viewport` is 0, or the ends have different signs, the end that is not positive is replaced: by the smallest positive value the axis holds below the other end, else by a tenth of the other end. When no end is positive, the axis uses `[1, 10]`. The chart logs a development warning, once per axis for the domain and once for the viewport. On a positive domain, values at or below 0 are not drawn.

`axisOptions.axisScales` is deprecated but keeps working. Replace `axisScales: { xAxisScale, yAxisScale }` with `xAxis={{ scale: xAxisScale }}` and `scale: yAxisScale` on each y axis. A per-axis `scale` wins; `yAxisScale` still applies to every y axis that sets no `scale`.

### Custom scales

`scale` also takes a factory: a function that returns a new continuous [d3 scale](https://d3js.org/d3-scale). Use it for a square-root, power, symmetric-log or other-base log axis:

```tsx
import { scaleLog, scalePow, scaleSqrt, scaleSymlog } from "d3-scale";

<CartesianChart
  data={data}
  xKey="x"
  yKeys={["y"]}
  xAxis={{ font, scale: () => scaleSymlog().constant(10) }}
  yAxis={[{ font, scale: () => scaleSqrt() }]}
>
  {/* ... */}
</CartesianChart>;

// Other factories:
// scale: () => scalePow().exponent(0.5)
// scale: () => scaleLog().base(2)
```

Pass the function, not a scale: `scale: () => scaleSqrt()`, not `scale: scaleSqrt()`. A factory replaces the axis's preset and `axisOptions.axisScales` for that axis. Define the factory outside the component, or keep it stable with `useCallback`: the chart compares factories by identity, so an inline factory is new on every render and makes the chart transform its data again each time.

**Who owns what.** The chart still decides where the axis starts and ends and how it fits the plot: the domain (from the data, `domain` and `viewport`), rounding the y ends taken from the data to nice values (when the scale has `nice`), the range, `domainPadding`, and pan and zoom. Your scale decides the shape between those ends (the square root, the exponent, the symlog constant, the log base) and which ticks to draw: the axis calls its `ticks(count)` when you give no `tickValues`. The chart works on copies of what the factory returns, so the factory may return a shared instance, and its `tickFormat` and other d3 members stay available for your own label formatters.

**What a scale must do.** It must map a value through a strictly increasing or decreasing transform, then linearly onto the range, as d3's linear, log, pow, sqrt and symlog scales do. `scaleRadial` passes the type and runtime checks but does not: see **Radial scales** below. These are type errors:

- `scaleTime` and `scaleUtc`: their domain is `Date`s. Use the `"time"` or `"utc"` preset on x.
- `scaleBand`, `scaleOrdinal` and `scalePoint`: they have no `invert`, which presses, pan and zoom need.
- `scaleQuantize`, `scaleQuantile`, `scaleThreshold`, `scaleSequential` and `scaleDiverging`: they are not continuous or have no settable range.

A factory that passes the type but not the chart's runtime check falls back to a linear axis, with a development warning that names the axis. `scaleIdentity` is one: its domain and range are a single array.

**Radial scales.** `scaleRadial` is not a square-root axis in a chart. It maps values linearly onto the squares of its range, and the chart sets that range in canvas pixels, so its curve depends on where the plot sits, and on a y axis it bends the other way. It also breaks under pan and zoom. Marks, presses, and the scales in render args and `useCartesianChartContext()` stay correct, but the axes and `onScaleChange` use a rebuilt scale. Once the view moves (by a gesture, [`setViewport`](../pan-zoom.mdx#moving-the-view-from-code), a [write to `state.matrix`](../pan-zoom.mdx#writing-the-matrix-yourself), or another chart on the same transform state), the axes draw their ticks, grid lines and labels away from the marks, and the x and first y scales that `onScaleChange` reports are off in the same way. For a square-root axis, use `scaleSqrt`.

**Where a factory is ignored.** With a development warning, the axis behaves as if `scale` were unset:

- on x, when the x column is not all numbers: a category axis, or a `Date` column (set `xAxis.scale: "utc"` to place `Date`s by time);
- on the y axes of a horizontal chart, where y is the category axis. Set `xAxis.scale` for the value axis.

**Nice ends depend on the scale.** A domain taken from the data is rounded in your scale's own terms: `() => scaleLog().base(2)` keeps `[1, 1024]`, while the `"log"` preset rounds it to `[1, 10000]`. A `domain` you pass is never rounded, so pass one to make two scales line up.

**Presses.** A press on a factory value axis turns the touch position into a value through a table of your scale's `invert`, sampled every half pixel across the plot, so `yIndex` and press values follow the scale's shape. `scalePow` with an exponent above 1 inverts imprecisely near 0, so a press value there is pixel-precise, not value-precise. On stacked bars zoomed by `k`, `yIndex` near a segment boundary can be off by up to about `k · 0.5` px.

**Several y axes.** A later y axis without `tickValues` draws the first axis's ticks at the same heights through its own scale ([shared grid lines](#axis-label-and-tick-notes)). Next to a linear first axis, a nonlinear one then gets uneven labels such as 64, 36, 16. Give it `tickValues`, or a `formatYLabel`.

**Scale types in render args.** Render args, `useCartesianChartContext()` and `onScaleChange` type the scales as `ChartScale`: call it, or use `domain`, `range`, `invert`, `ticks` and `copy`. For a d3-only member such as `tickFormat`, build a d3 scale of the type you configured with the chart scale's domain and range: `scaleLinear().domain(xScale.domain()).range(xScale.range())` on a preset linear axis, `scaleLog()` on a log axis, `scaleUtc()` or `scaleTime()` on a time axis. On a factory axis, call your factory: `myScale().domain(xScale.domain()).range(xScale.range())` keeps its base, exponent or constant. It needs no cast, and it leaves the chart's scale as it is.

### Time scales

Time scales are opt-in. Set `xAxis.scale` to `"utc"` (recommended) or `"time"` to place x values by time instead of by index:

```tsx
const data = [
  { date: new Date(Date.UTC(2026, 0, 1)), price: 10 },
  { date: new Date(Date.UTC(2026, 0, 2)), price: 12 },
  { date: new Date(Date.UTC(2026, 0, 11)), price: 9 },
];

<CartesianChart
  data={data}
  xKey="date"
  yKeys={["price"]}
  xAxis={{ font, scale: "utc", tickCount: 4 }}
>
  {({ points }) => <Line points={points.price} color="red" strokeWidth={2} />}
</CartesianChart>;
```

- **`"utc"` or `"time"`:** `"utc"` puts ticks on UTC calendar boundaries and shows the same chart on every device. `"time"` uses the device's time zone, so ticks fall on local midnights and follow summer time changes; use it when the dates are local days.
- **Columns:** the x column may hold `Date`s or epoch milliseconds (numbers). Every value must be a valid `Date` or a finite number; otherwise the axis is not a time axis (x values keep their input order and index spacing, as a `Date` column does without a scale) and a development warning names the first bad value. The data is sorted by time, and a single point spans a day each side.
- **Inputs:** `domain.x`, `viewport.x`, `xAxis.tickValues` and `transformConfig.panBounds.x` accept `Date`s as well as numbers. `domain.x`, `viewport.x` and `transformConfig.panBounds.x` are compared by value, so writing `new Date(…)` inline in them does not reset the chart on re-render.
- **Labels:** without a `formatXLabel`, ticks are labeled with the time scale's default format, which names the largest calendar boundary each tick starts: "2026" on a new year, "March" on a new month, "Mar 08" on a Sunday, "Fri 02" on another day, "06 PM" on an hour. The same function measures and draws the labels. `formatXLabel` and `labelRenderer` receive a `Date` for a `Date` column and the number for an epoch-ms column.
- **UI thread values are numbers:** press state `x.value`, each point's `xValue` in `points`, `xScale`, `xTicks` and `onScaleChange` domains hold epoch milliseconds. Keep them as numbers inside worklets, and read a date on the JS thread with `new Date(ms)` (for example after `scheduleOnRN` from `react-native-worklets`). Start the press state with a number too, for example `useChartPressState({ x: 0, y: { price: 0 } })`.
- **Orientation:** time scales apply to vertical charts. On a horizontal chart `"time"` and `"utc"` are ignored with a development warning.

A `Date` column without a time scale still works: points keep index spacing and input order, labels receive the `Date`, and press values are epoch milliseconds. Mixing `Date`s and numbers in one x column is meant for time scales; without one, a column with any `Date` labels every value as a `Date`. [Follow mode](../pan-zoom.mdx#streaming-data) needs a time scale for dates.

### Aligning charts

Each y axis normally reserves the width of its widest label, so two charts with different label lengths start their plots at different x positions. Set `labelWidth` on the y axis to reserve a fixed label column instead:

```tsx
<>
  <CartesianChart
    data={revenue}
    xKey="month"
    yKeys={["value"]}
    yAxis={[{ font, labelWidth: 72 }]}
  >
    {/* ... */}
  </CartesianChart>
  <CartesianChart
    data={users}
    xKey="month"
    yKeys={["value"]}
    yAxis={[{ font, labelWidth: 72 }]}
  >
    {/* ... */}
  </CartesianChart>
</>
```

Charts with the same `labelWidth`, `labelOffset`, tick mark settings, title and `padding` share the same plot edge, even when one of them has no labels. Labels stay right-aligned on left axes and left-aligned on right axes; a label wider than `labelWidth` is not truncated and overflows away from the plot. A custom `labelRenderer` still receives its own measured box. `labelWidth` has no effect on inset labels.

### `frame`

The `frame` is an optional prop that draws a line around the plot area (`chartBounds`). If it is not present, the chart renders no frame (unless the deprecated `axisOptions` is set). It is an object with the following properties:

|       Property       | Type                                                                                      | Description                                                                                                                                                                                                                                |
| :------------------: | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|   **`lineColor`**    | <pre>Color (RN Skia Color)</pre>                                                          | Defines the color of the frame. It will default to `hsla(0, 0%, 0%, 0.25)` if none is provided.                                                                                                                                            |
|   **`lineWidth`**    | <pre>number &#124; \{top?: number; bottom?: number; left?: number; right?: number\}</pre> | Defines the width of the frame, for all four sides or per side. It will default to `Stylesheet.hairlineWidth` if none is provided; in the per-side form, a side you leave out is a hairline. A value of `0` hides the frame, or that side. |
| **`linePathEffect`** | <pre>`DashPathEffect`</pre>                                                               | Currently accepts the `<DashPathEffect />` from `react-native-skia` so one can add dashes to the frame. In the future this prop may accept other line path effects as well.                                                                |

The example below turns the grid lines off (`lineWidth: 0` on both axes), so only the frame is drawn around the plot.

<LiveExample example={cartesianFrame} hint="Pick a frame style." />

### `chartPressState`

The `chartPressState` prop allows you to pass in Reanimated `SharedValue`s that will be used to track the user's "press" gesture on the chart. This is generally used for creating some sort of tooltip/active value indicator. See the [Chart Gestures page](./chart-gestures.mdx) for more in-depth information on how to use this prop.

The `chartPressState` prop has a type of `ChartPressState | ChartPressState[]`, where `ChartPressState` is an object generated from the `useChartPressState` hook.

:::info
If you have a data point whose y-value is `null` or `undefined`, when that point is "active" the gesture state will return `NaN` for the y-value and y-position.
:::

### `renderOutside`

The `renderOutside` prop is identical to [the `children` prop](#children-required) in form, but it will render elements at the root of the Skia canvas (not inside of a clipping group). This allows you to render elements outside of the bounds of any axes that you have configured. It draws after the axes and `children`, so on top of them, and it does not move with pan and zoom.

The example below draws a marker and a label at the latest price. In `children` they are clipped to the plot area, so the marker is cut in half and the label is hidden. In `renderOutside` they can use the space that `padding={{ right: 48 }}` leaves next to the plot.

<LiveExample
  example={cartesianRenderOutside}
  hint="Switch between children and renderOutside."
/>

### `onChartBoundsChange`

The `onChartBoundsChange` prop is a function of the shape `onChartBoundsChange?: (bounds: ChartBounds) => void;` that exposes the chart bounds, useful if you need access to the chart's bounds for your own custom drawing purposes.

### `gestureLongPressDelay` <i>deprecated</i>

:::warning
While the `gestureLongPressDelay` prop is still supported, it is deprecated in favor `chartPressConfig` prop. The `gestureLongPressDelay` prop may be removed in a future release.
:::

The `gestureLongPressDelay` prop allows you to set the delay in milliseconds before the pan gesture is activated. Defaults to `100`.

### `chartPressConfig`

The `chartPressConfig` prop configures the press gesture. It accepts an object with these optional properties:

- `pan`: the configuration of the underlying pan gesture (below).
- `tap`: `true` or `{ maxDistance?: number; target?: "lane" | "mark" }`. A quick tap selects the datum that `hitMode` or `tap.target` finds on the first press state, and a tap on the selected datum, or outside the plot area, clears it. With `target: "mark"`, a tap on another series' segment of the selected stack selects that segment instead. See [Tap to select](./chart-gestures.mdx#tap-to-select). Off by default.
- `selectOnRelease`: a press ends by selecting the last datum it showed, instead of returning to the previous selection. Off by default.
- `hover`: a mouse or trackpad pointer over the chart drives the first press state as a press would, without selecting. On by default on the web when the primary pointer can hover (a mouse or trackpad); off in phone browsers and on native. See [Hover](./chart-gestures.mdx#hover).
- `hitMode`: `"category"` (the default) or `"nearest"`: how a press, hover or tap finds its datum. `"nearest"` finds the nearest point where `points` places it (for a stacked bar, at the datum's own value, not the segment's drawn top). `tap.target` (`"lane"` or `"mark"`) changes only taps, so a tap above a short bar can select it or miss. See [Hit modes](./chart-gestures.mdx#hit-modes).

`pan` accepts these optional properties:

- `activateAfterLongPress`: Configuration for when the gesture should activate after a long press
- `activeOffsetX`: The minimum horizontal pan distance required before the gesture activates
- `activeOffsetY`: The minimum vertical pan distance required before the gesture activates
- `failOffsetX`: The maximum allowed horizontal pan distance before the gesture fails
- `failOffsetY`: The maximum allowed vertical pan distance before the gesture fails
- `simultaneousWithExternalGesture`: One or more external Gesture Handler gesture refs that should run simultaneously with the chart press gesture. This is useful for charts inside scroll views or other gesture-aware containers.

These properties correspond directly to the [React Native Gesture Handler's PanGesture configuration options](https://docs.swmansion.com/react-native-gesture-handler/docs/2.x/gestures/pan-gesture#config).

Explicit `0` values are honored for these options. For example, `activateAfterLongPress: 0` is applied rather than treated as an omitted value.

```tsx
<CartesianChart
  // ...
  chartPressState={state}
  chartPressConfig={{
    pan: { activateAfterLongPress: 200 },
    tap: true,
    selectOnRelease: true,
  }}
/>
```

With a `transformState` and pinch enabled, a pinch must have both fingers down before the press activates (100 ms by default). A finger held still for longer starts a press, and a second finger then joins the press instead of pinching.

### `transformState`

The `transformState` prop allows you to pass in a transform state object that enables pan and zoom interactions with the chart. This object is typically created using the `useChartTransformState` hook. When provided, users can:

- Pinch to zoom in/out of the chart
- Pan around the zoomed chart view
- Call `resetViewport()` on `ref.actions` or `actionsRef` to show the unzoomed chart again

Example usage:

```tsx
import { CartesianChart, useChartTransformState } from "victory-native";

function MyChart() {
  const { state: transformState } = useChartTransformState();

  return (
    <CartesianChart
      data={data}
      xKey="date"
      yKeys={["value"]}
      transformState={transformState} // 👈 enable pan/zoom
    >
      {/* ... */}
    </CartesianChart>
  );
}
```

### `transformConfig`

An optional configuration object for customizing transform behavior when `transformState` is provided. Its type is exported as `ChartTransformConfig`. It accepts the following properties:

```typescript
{
  pan?: {
    enabled?: boolean; // Enable/disable panning gesture (defaults to true)
    dimensions?: "x" | "y" | readonly ("x" | "y")[]; // Control which dimensions can be panned
    activateAfterLongPress?: number; // Minimum time to press before pan gesture is activated
    activeOffsetX?: number | readonly [number, number]; // Horizontal movement required before pan activates
    activeOffsetY?: number | readonly [number, number]; // Vertical movement required before pan activates
    failOffsetX?: number | readonly [number, number]; // Horizontal movement range before pan fails
    failOffsetY?: number | readonly [number, number]; // Vertical movement range before pan fails
  },
  pinch?: {
    enabled?: boolean; // Enable/disable pinch gesture (defaults to true)
    dimensions?: "x" | "y" | readonly ("x" | "y")[]; // Control which dimensions can be zoomed
  },
  panBounds?: {
    x?: readonly [number | Date, number | Date] | "data"; // How far the view can be panned, in data units
    y?: readonly [number, number] | "data";
  },
  zoomLimits?: {
    x?: { min?: number; max?: number }; // Scale factors, 1 = unzoomed
    y?: { min?: number; max?: number };
  },
  overscroll?: "clamp" | "rubberBand"; // At a pan bound: stop (default), or resist and spring back
  momentum?: boolean | { deceleration?: number }; // Keep panning after the finger lifts (default off)
  snap?: { x?: "category" | number; y?: "category" | number }; // Align the view's edge after a gesture
  geometry?: "scale" | "fixed"; // Marks grow with the zoom (default), or keep their stroke, point and corner sizes
}
```

See [Pan bounds and zoom limits](../pan-zoom.mdx#pan-bounds-and-zoom-limits),
[Momentum, snapping and rubber band](../pan-zoom.mdx#momentum-snapping-and-rubber-band)
and [Mark size under zoom](../pan-zoom.mdx#mark-size-under-zoom).

The pan offset options correspond to React Native Gesture Handler pan gesture
configuration and explicit `0` values are honored. These options are useful when
a chart lives inside a scrollable container. For example, an x-only chart pan can
wait for clear horizontal intent and fail quickly for vertical scroll intent:

```typescript
<CartesianChart
  transformState={transformState}
  transformConfig={{
    pan: {
      dimensions: "x",
      activeOffsetX: [-20, 20],
      failOffsetY: [-12, 12],
    },
    pinch: { enabled: false },
  }}
  // ... other props
/>
```

For example, to restrict panning and zooming to only the x-axis:

```typescript
<CartesianChart
  transformState={transformState}
  transformConfig={{
    pan: { dimensions: "x" },
    pinch: { dimensions: "x" }
  }}
  // ... other props
/>
```

### `customGestures`

The `customGestures` prop allows you to provide custom gesture handlers that will work alongside (or instead of) the default chart press gestures. It accepts a gesture composed with the `Gesture` API of React Native Gesture Handler, for example `Gesture.Race(tap)`. To type a variable that holds one, use `ReturnType<typeof Gesture.Race>`. The `ComposedGesture` type that Gesture Handler 3 exports is for its hook gestures, which the chart does not accept.

When both `customGestures` and `chartPressState` are provided, the gestures will be composed using `Gesture.Race()`, allowing either gesture to be active.

Pass the same gesture object on each render: build it with `useMemo` (or let React Compiler memoize it). A new gesture on each render makes the chart compose and attach its gestures again on each render.

```ts
const composed = useMemo(
  () =>
    Gesture.Race(
      Gesture.Tap().onStart((e) => {
        actionsRef.value?.selectAt(state, e.x, e.y);
      }),
    ),
  [actionsRef, state],
);
```

To select with a tap, `chartPressConfig.tap` does this without a custom gesture, and also toggles the selection and clears it on a tap outside the plot area.

If a custom gesture runs on the UI thread and needs to call chart actions from a worklet, pass a Reanimated shared value to `actionsRef` and read `actionsRef.value` inside the gesture callback.

### `actionsRef` <i>deprecated</i>

:::warning
Deprecated in favor of the `ref` prop for JS callers. Use `ref.actions` to access the same functionality. A shared-value `actionsRef` is still the way to call the actions from a worklet, because `ref.actions` can't be called there.
:::

The `actionsRef` prop allows you to get programmatic access to certain chart actions. It accepts either a React mutable ref or a Reanimated shared value ref that will be populated with methods to control chart behavior. Use a mutable ref for normal JS callbacks, and a shared value ref when a worklet gesture needs to read the actions on the UI thread. Currently supported actions:

- `select(state, index)`: select the datum at a data index on one of the chart's press states. See [Selection](./chart-gestures.mdx#selection).
- `clearSelection(state)`: clear one of the chart's press states' selection.
- `selectAt(state, x, y)`: select the datum at a point on the canvas, as a press there would show it on the unzoomed chart. `x` and `y` are canvas coordinates before the pan and zoom transform, so on a panned or zoomed chart a gesture's `e.x` and `e.y` can name another datum than a press at the same spot. This is useful for programmatically highlighting specific data points.
- `handleTouch(state, x, y)` <i>deprecated</i>: the old name of `selectAt`. It does the same and warns once in development.
- `setViewport(window, options?)`: show a window in data units, for example `{ x: [10, 40] }`. Needs a `transformState`. See [Moving the view from code](../pan-zoom.mdx#moving-the-view-from-code).
- `resetViewport(options?)`: show the unzoomed chart (the `viewport` prop's window). Pass `{ animate: true }` to either to ease there.

`select` and `clearSelection` do nothing, and warn once in development, for a press state that is not one of the chart's `chartPressState`, and `select` for an index outside the data.

:::info `handleTouch` is now `selectAt`, and it selects (changed in 45.0.0)
`selectAt` replaces `handleTouch`, which still works and warns once in development. On one of the chart's own press states it selects the datum at that point: it writes the same values and positions as `handleTouch` did, and also sets `isSelected`. A later data change keeps that selection on the same x value instead of resetting the state, and a press returns to it when it ends. For any other press state, it writes the values as `handleTouch` did, without selecting.

- The state ends inactive and selected (`isActive` `false`, `isSelected` `true`). Show a tooltip on `isActive || isSelected`; setting `isActive` before the call no longer keeps it shown.
- `ref.actions` methods called from JS run on the UI thread, so press state values read right after the call are not yet updated. Read them in a worklet or `useAnimatedReaction`, or use `onSelectionChange`.
- `ref.actions.selectAt` can't be called from a worklet. From a gesture callback, pass a shared value to `actionsRef` and call `actionsRef.value?.selectAt`.

:::

These methods exist only when the handle's type has a press state: `CartesianActionsHandle<typeof state>`. Without one (`CartesianActionsHandle`), the handle has only `setViewport` and `resetViewport`.

Example usage:

```tsx
function MyChart() {
  const { state } = useChartPressState({ x: 0, y: { highTmp: 0 } });
  const actionsRef = useRef<CartesianActionsHandle<typeof state>>(null);

  const highlightPoint = () => {
    // Programmatically highlight a point at coordinates (100, 200)
    actionsRef.current?.selectAt(state, 100, 200);
  };

  return (
    <CartesianChart
      actionsRef={actionsRef}
      chartPressState={state}
      // ... other props
    />
  );
}
```

Shared-value ref example for custom gestures:

```tsx
function MyChart() {
  const { state } = useChartPressState({ x: 0, y: { highTmp: 0 } });
  const actionsRef = useSharedValue<CartesianActionsHandle<
    typeof state
  > | null>(null);

  const tap = useMemo(
    () =>
      Gesture.Race(
        Gesture.Tap().onStart((event) => {
          actionsRef.value?.selectAt(state, event.x, event.y);
        }),
      ),
    [actionsRef, state],
  );

  return (
    <CartesianChart
      actionsRef={actionsRef}
      chartPressState={state}
      customGestures={tap}
      // ... other props
    />
  );
}
```

### `ref`

The `ref` prop provides access to the chart's canvas and actions through a ref object. It exposes both the underlying Skia canvas and chart control methods. Currently exposes:

- `canvas`: Access to the underlying Skia canvas instance, allowing direct canvas operations like `redraw()` and `makeImageSnapshot()`
- `actions`: Same actions as `actionsRef`, providing methods to control chart behavior programmatically

Type the ref as `CartesianChartRef<typeof state>` for a chart with a press state (`CartesianChartRef<typeof state | undefined>` also works). A chart without a `chartPressState` takes a plain `CartesianChartRef`, which has the viewport actions.

Example usage:

```tsx
function MyChart() {
  const { state } = useChartPressState({ x: 0, y: { sales: 0 } });
  const chartRef = useRef<CartesianChartRef<typeof state>>(null);

  const handleSnapshot = async () => {
    if (chartRef.current?.canvas) {
      // Take a snapshot of the chart
      const snapshot = await chartRef.current.canvas.makeImageSnapshot();
      // Skia 3 returns a promise; Skia 2 returns the string.
      const base64 = await snapshot.encodeToBase64(ImageFormat.PNG, 100);
      // const imgUri = `data:image/png;base64,${base64}`
      // Use the snapshot...
    }
  };

  const simulateTouch = () => {
    // Use actions to trigger touch programmatically
    chartRef.current?.actions.selectAt(state, 100, 200);
  };

  return (
    <CartesianChart
      ref={chartRef}
      chartPressState={state}
      // ... other props
    />
  );
}
```

In **headless** mode, `ref.current.canvas` is always `null` because no `Canvas` is mounted. Use your host's offscreen Skia surface instead. See [Headless rendering](../headless-rendering.md).

### `explicitSize`

An object `{ width: number; height: number }` that seeds chart dimensions without waiting for React Native `onLayout`. **Required when using `headless`.** Can be used alone to render at a fixed size while keeping the normal mounted chart chrome.

### `headless`

When `true` (and `explicitSize` is set), renders a Skia-only subtree with no `View`, `Canvas`, or gesture handlers—intended for offscreen render hosts. See [Headless rendering](../headless-rendering.md).

### `contexts`

An array of React contexts to make available to the components you render inside the chart.

The chart is drawn on a Skia canvas, which React renders separately from the rest of your app, so React context does not flow into it. The chart's own contexts (`useCartesianChartContext`, `useCartesianTransformContext`) always work. For your own contexts, such as a theme, list the ones your chart children read:

```tsx
const ThemeContext = React.createContext(lightTheme);

function ThemedLine({ points }: { points: PointsArray }) {
  // Without `contexts`, this would be the default value of `ThemeContext`.
  const theme = React.useContext(ThemeContext);
  return <Line points={points} color={theme.lineColor} strokeWidth={3} />;
}

function MyChart() {
  return (
    <CartesianChart
      data={DATA}
      xKey="day"
      yKeys={["highTmp"]}
      contexts={[ThemeContext]}
    >
      {({ points }) => <ThemedLine points={points.highTmp} />}
    </CartesianChart>
  );
}
```

Content from [`renderOutside`](#renderoutside) is drawn on the same canvas, so it reads the listed contexts in the same way.

The canvas only updates when one of the listed contexts changes, so list the contexts your chart children actually read rather than every context in your app. Hooks that are built on context, like a theme or navigation hook from another library, need the context they read to be listed too; when a library does not export its context, read the value outside of the chart and pass it down as a prop instead.

### `onScaleChange`

A callback function that is called whenever the chart's scales change, either due to data updates or zoom/pan transformations. The function receives two parameters:

- `xScale`: the current x-axis scale, a `ChartScale`
- `yScale`: the current scale of the first y axis, a `ChartScale`

This is useful for tracking scale changes and accessing the current domain/range of the chart, especially during zoom and pan interactions. During a pan or a pinch it is not called every frame: it is called when the axes need a new set of ticks (the view has moved more than a quarter of its width or height, or its visible span has changed by more than 10%, since the last call), when the plot area is resized, and once more when the view comes to rest, so the scales it reports can lag the screen by up to that much; once the view is at rest they are exact. A scale's domain is not always the visible window: under a static `viewport` it spans all the data. To read the window, invert the plot's edges (`xScale.invert(chartBounds.left)`), as in [Pan/Zoom](../pan-zoom.mdx#how-often-the-transform-reaches-react), which also lists frame-accurate alternatives. It is not called again while the scales are unchanged, so an inline callback that sets state does not re-render without end.

```tsx
<CartesianChart
  onScaleChange={(xScale, yScale) => {
    console.log("X domain:", xScale.domain());
    console.log("Y domain:", yScale.domain());
  }}
  // ... other props
/>
```

### `gestureHandlerConfig`

The `gestureHandlerConfig` prop allows you to configure the underlying [React Native Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/docs/2.x/gestures/gesture-detector#properties) instance. This is useful for fine-tuning gesture interactions, such as enabling/disabling context menus or adjusting touch behavior on web platforms.

It accepts an object of type `GestureHandlerConfig` with the following optional properties:

- `userSelect`: Controls text selection behavior during gestures (primarily web).
- `enableContextMenu`: Determines if the context menu should appear on long press (primarily web).
- `touchAction`: Manages touch behavior, like preventing scrolling during gestures (primarily web).

Example usage:

```tsx
import { CartesianChart } from "victory-native";

function MyChart() {
  return (
    <CartesianChart
      data={data}
      xKey="date"
      yKeys={["value"]}
      gestureHandlerConfig={{
        enableContextMenu: false, // Disable context menu on long press
        touchAction: "none", // Prevent browser default touch actions
      }}
    >
      {/* ... */}
    </CartesianChart>
  );
}
```

## Render Function Fields

The `CartesianChart` `children` and `renderOutside` render functions both have a single argument that is an object with the following fields.

### `points`

An object of the form `Record<YKey, PointsArray>` where `YKey` is the type of the `yKeys` argument to the `CartesianChart` component and `PointsArray` is of the following shape:

```ts
type PointsArray = {
  x: number;
  xValue: number;
  y: number;
  yValue: number;
}[];
```

This object exposes the raw data in a transformed form for drawing on the Skia canvas.

As an example, if you pass `yKeys={["highTmp"]}` to a `<CartesianChart />` element, then `points.highTmp` will give you an array of points to either use directly for drawing purposes, or to pass to an e.g. [`Line`](./line/line.md) or [`Bar`](./bar/bar.md) component.

:::tip
The points object is technically a Proxy of an empty object. When you try to log the entire points object directly, you won't see the computed results because the underlying target object is always empty. Instead, you need to log the specific key you're interested in. This is because the Proxy's get trap intercepts the property access, dynamically computing and caching the results only for accessed keys.

```tsx
console.log(points); // always {}
console.log(points[YKey]); // [{ x: 0, xValue: 0, y: 0, yValue: 0 }, ...] etc
```

:::

### Chart context hook

`useCartesianChartContext` exposes the current Cartesian `xScale` and `yScale` to custom components rendered inside a `CartesianChart`. This is useful for custom overlays that need the chart's scales. `yScale` is the first y axis's scale; points and bars of a key on another axis use that axis.

```tsx
import { useCartesianChartContext } from "victory-native";

function CustomOverlay() {
  const { xScale, yScale } = useCartesianChartContext();

  // Use xScale/yScale to draw custom Skia content.
  return null;
}
```

The hook must be used from components rendered as chart children or `renderOutside` content.

### `canvasSize`

An object of the shape `{ width: number; height: number; }` that represents the overall size of the Skia canvas that the chart renders on.

### `chartBounds`

An object of the shape `{ left: number; right: number; bottom: number; top: number; }` that represents the Skia coordinates of the bounding box for the "drawing area" of the chart (that is, the area that sits inside of the chart's axes).

### `xScale`

A `ChartScale` that maps the raw data's independent variable onto the canvas's horizontal axis. At runtime it is a d3 scale: for the presets, a linear scale (also for `"time"` and `"utc"`, over epoch milliseconds) or a log scale; for a [custom scale](#custom-scales), a copy of your scale.

### `yScale`

A `ChartScale` that maps the raw data's dependent variables onto the canvas's vertical axis (the first y axis). At runtime it is a d3 linear or log scale, or a copy of your scale for a [custom scale](#custom-scales).

### `xTicks`

a `number[]` which holds the normalized values of the canvas's horizontal axis. To map into canvas position values, use `xScale` (i.e. `xScale(xTicks[0])`)

### `yTicks`

a `number[]` which holds the normalized values of the canvas's vertical axis. To map into canvas position values, use `yScale` (i.e. `yScale(yTicks[0])`)

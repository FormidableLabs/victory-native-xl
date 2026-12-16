# victory-native

## 45.0.0

### Major Changes

- Bars on a later y axis measure from that axis. `Bar`, `BarGroup.Bar`, `StackedBar` and the bar path hooks took their 0 from the first y axis, so a bar whose key is on another axis started at the first axis's 0, and a `StackedBar` stacked in the first axis's units. Each bar now uses the axis that places its key (the last `yAxis` entry whose `yKeys` lists it), and each `BarGroup.Bar` its own. Points you build yourself (for example with `map` and a spread) use the first axis as before; slices and filters of `points` keep their axis. Charts with one y axis are unchanged. **Migration:** if your app rescaled the values of such bars to fit the first axis's 0, remove the rescaling. To draw a bar on the first axis as in 44.x, give it a copy of its points, for example `points.vol.map((p) => ({ ...p }))`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Indexes count in your `data` order. When `xKey` is numeric or on a time scale, the chart still draws a copy sorted by x, but every index it takes or reports is now the index of the datum in the `data` array you pass, not its position in the sorted copy. The array you pass is never changed. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  This applies to `matchedIndex` on a press state, `initialSelectedIndex` and `onSelectionChange` in `useChartPressState`, the `select` action, `datumIndex` in `BarLabelContext`, `datumIndex` and `rowIndex` in `StackedBarOptionsContext` and `HorizontalStackedBarOptionsContext`, and `datumIndex` in the candlestick options context and `CandlestickGeometry`. The `key` of each path from `useStackedBarPaths`, `useHorizontalStackedBarPaths` and `useCandlestickPaths` is built from `datumIndex`, so it changes too. Data that is already sorted by x, or that has a string x, gets the same indexes as before. The `points` in the render function stay in x order, so an index from the chart is no longer a position in `points` when `data` is out of x order. **Migration:** if you mapped a sorted index back to your data, remove that step and read `data[index]`. To use a chart index as a position in `points`, sort `data` by x before you pass it.

- A vertical chart with non-numeric x values (strings, or `Date`s without a time scale), a `font` or `labelRenderer`, and no x `tickCount` or `tickValues` now draws as many category labels as fit the plot at an even stride, instead of 5. A week of days shows all 7, and long labels on a narrow chart show fewer than 5. The axis measures every label. When they do not all fit, it labels every Nth category counted from the first, with the smallest N that leaves 4 px between labels, so the gaps are even. Under `viewport.x`, N depends only on how many categories the plot shows, so a pan keeps the same categories labelled. Each label is centred on its category and kept inside the plot. A label pushed inside the plot at either end is hidden when it comes within 4 px of its neighbour, also during a live pan or zoom. A `tickCount` you set still picks that many labels, the first and last included. Rotated labels pack by their rotated size. The render-function `xTicks` hold the fitted ticks. **Migration:** set `tickCount: 5` on `xAxis` (or `axisOptions`) to keep the 44.x labels. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Scales are typed as `ChartScale` instead of d3's `ScaleLinear`. Render args (`xScale`, `yScale`), `useCartesianChartContext()`, `onScaleChange(xScale, yScale)` and the axis props now use `ChartScale`, a small structural type for a continuous, invertible scale: call it, `domain`, `range`, `invert`, `ticks` and `copy`. `ChartScale` and `ChartScaleFactory` are exported; `Scale` is now a deprecated alias of `ChartScale`. The scale objects at runtime are unchanged: preset axes still hold d3 linear or log scales. **Migration:** code that annotates these scales as `ScaleLinear`, or calls d3-only members on them (`tickFormat`, `nice`, `clamp`, `interpolate`, `unknown`, `rangeRound`), stops compiling. This includes code typed with `Scale`, which is now `ChartScale`. Annotate with `ChartScale` (`onScaleChange={(xScale: ChartScale, yScale: ChartScale) => …}`). Where you need a d3-only member, build a d3 scale with the chart scale's `domain()` and `range()`: `scaleLinear()` on a linear axis, `scaleLog()` on a log axis, `scaleUtc()` or `scaleTime()` on a `"utc"` or `"time"` axis, and a call of your own factory on a factory axis. It needs no cast, and it leaves the chart's scale as it is. d3-zoom's `rescaleX` and `rescaleY` accept and return `ChartScale`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Fix charts whose x column holds `Date` values (#591, #227). On native the chart threw "[Worklets] Cannot copy value of type `Date`" as soon as it mounted, and press state could not hold the date. A `Date` now crosses to the UI thread as its epoch milliseconds (`date.getTime()`; an Invalid Date becomes `NaN`): ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - Chart press state `x.value` and each point's `xValue` in the `points` render argument hold epoch ms for a `Date` column. Read a date back on the JS thread with `new Date(value)`. On web, where these held a `Date`, they now hold a number too.
  - `formatXLabel` and a `labelRenderer` still receive a `Date` for a `Date` column, as does a horizontal chart's category axis `formatYLabel`, so existing label code keeps working.
  - Without a time scale the points keep index spacing and input order, as before, and on a vertical chart a development warning suggests `xAxis.scale: "utc"` to space them by time.

  **Migration:** where code calls `Date` methods on press `x.value` or `points[].xValue`, wrap the value in `new Date(value)`.

- `domainPadding` is now exact pixels, with or without a `viewport`, as documented. Before, without a viewport, padding was squeezed by the plot width (25 px on a 300 px plot came out as 21.4 px), and on y the scale was niced after padding, which added more space (10 px could come out as 25 px or more). Now the y domain ends taken from the data are niced first and the padding is added on top in pixels, so the y domain ends sit exactly `domainPadding` from the plot edges; `chartBounds` still include the padding. Padding wider than the plot is scaled down so the data collapses to one point instead of flipping, and negative padding counts as 0. **Migration:** with `domainPadding`, x data now sits further in from the plot edges, and y data reaches closer to them. To get roughly the old x look, set the x padding to `p · W / (W + left + right)`, where `W` is the plot width (`chartBounds.right - chartBounds.left`) and `left`/`right` are your old paddings. For y, raise the padding, or widen `domain.y`, until the gaps match. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- On the web, `chartPressConfig.hover` is on by default for `CartesianChart` and `PolarChart` with a press state, when the browser's primary pointer can hover (a mouse or trackpad). A pointer over the chart now drives the first press state: `isActive` is `true`, and `matchedIndex`, `x` and `y` follow the pointer. Hover never selects. Phone browsers and native platforms do not change; set `hover: true` for an iPad or Android pointer. **Migration:** add `hover: false` to the chart's `chartPressConfig`, and keep its other keys, to keep the 44.x web behaviour. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  Thanks to @adamhari for #694, whose hover work suggested hover on by default on the web, hover that survives a click, and a pie hover that misses the hole.

- Log axes draw fewer ticks. A log scale over a few decades generates a tick for every subdivision (1, 2, 3 … 9, 10, 20 …), which drew overlapping labels and dense grid lines. Generated ticks are now thinned by the scale's own `tickFormat`: a tick it leaves unlabeled is dropped, so with the default tick count a domain of `[1, 1024]` draws 1, 10, 100, 1000 and `[1, 100]` draws 1, 2, 10, 20, 100. If thinning would leave fewer than 2 ticks, none are dropped. This applies to the `"log"` preset and to scale factories that have a `tickFormat`, on x and y, with or without a viewport or transform. Linear, time and other scales are unchanged. **Migration:** to keep the 44.x ticks, or minor grid lines on a log axis, pass `tickValues` and leave `tickCount` unset (or set it to the list's length). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- When a chart's data content changes while it is not being pressed, its press states now return to the initial values `useChartPressState` created them with, not only their positions. Before, `isActive`, `matchedIndex`, `yIndex`, and the positions were reset but `x.value` and `y[key].value` kept the last pressed values, so "not pressed" could mean either the initial values or stale ones. Code that reads `state.x.value` or `state.y[key].value` after the data changes, without a press in between, now reads the initial values. A press on a chart with no data also reports these initial values. Press states built by hand, without `useChartPressState`, keep their x and y values as before. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  A data change means different content: other x or y values, a different `xKey`, or a different set of `yKeys`. A new `data` array with the same values (for example one built inline on every render) is not a change and no longer resets press state at all, and neither is mounting or remounting a chart. A press in progress is never reset; it re-reads the point under the finger. A press state that holds a selection keeps it. **Migration:** to keep the pressed point across data changes, make it a selection: add `selectOnRelease: true` to the chart's `chartPressConfig`, or call `select`. A selection follows its x value, shows that datum's new values, and clears when that x value is gone. To keep the old values, copy them out while `isActive` is true.

- `useChartPressState` widens a single literal `x` in the state it returns, for example `x: 0` from an init written `as const`, to `number` or `string`, so the chart accepts the state. A union of literals, a branded type and a template literal are kept. The new `ChartPressX` type names the widened x. `ChartPressState<I>` does not widen, so generic code reads and writes `I["x"]` values with no cast. Two ways to name the state's type no longer compile: `ChartPressState<typeof INIT>` for an init written `as const` (use `typeof state`), and `ChartPressState<{ x: X; … }>` in a function generic over the x type `X` (write `ChartPressState<{ x: ChartPressX<X>; … }>`). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `ChartPressState` has a new required `isSelected` shared value: a press state built by hand, without `useChartPressState`, now needs one to typecheck. The new `PolarPressState` has it too. `handleTouch(state, x, y)` (now deprecated for `selectAt`, which does the same) on one of the chart's own press states now selects the category at that point: it writes the same values as before, sets `isSelected`, and a later data change keeps the selection by x value instead of resetting the state. For any other press state it writes the values as before, without selecting. The state ends inactive and selected (`isActive` false, `isSelected` true), so show a tooltip on `isActive || isSelected`; setting `isActive` before the call no longer keeps it shown. `ref.actions.handleTouch` can no longer be called from a worklet; use a shared-value `actionsRef` there. **Migration:** add `isSelected: makeMutable(false)` to a press state built by hand. Rename `handleTouch` to `selectAt`, show a tooltip on `isActive || isSelected`, and remove any `isActive` write before the call. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A press state's `yIndex` is the index in `yKeys` of the series it names, and a stacked segment is found by stacking every y key in `yKeys` order. A press state that tracked only some y keys, or listed them in another order than `yKeys`, stacked only its own keys in its own order: it could report the wrong segment, or the same `yIndex` for two segments. A press state that lists every y key in `yKeys` order reports the same `yIndex` as before. **Migration:** read the key as `yKeys[yIndex]`, not from the press state's keys. On a chart that draws a stack next to other series (a line over the bars), list the stacked keys first in `yKeys`, in stack order. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Raise the peer dependency floors to `react-native >=0.86`, `react-native-reanimated >=4.5.0 <5.0.0`, `react-native-worklets >=0.10.0` and `react-native-gesture-handler >=2.32.0 <4.0.0`. These are the versions in Expo SDK 57, so an Expo app needs SDK 57 or newer. Older Gesture Handler 2.x and Worklets 0.7–0.8 cannot install with current React Native, and nothing below these floors was tested with v45. React, `react-native-skia` and the runtime dependencies do not change. **Migration:** upgrade React Native (or the Expo SDK) first, as its own change, then upgrade victory-native; or stay on 44.x. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Remove the deprecated `CartesianAxis` component. The `axisOptions` prop is unchanged. **Migration:** move the `CartesianAxis` settings to the `xAxis`, `yAxis` and `frame` props on `CartesianChart`; the migration guide shows the change. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A later linear y axis without `tickValues` now labels round values at the first axis's tick heights. It takes a domain that puts values stepped by 1, 2 or 5 times a power of 10 there, with its data inside the plot, so a dual-axis chart reads `600, 400, 200` instead of `587.5, 400, 212.5`. This applies when both axes are linear, the first axis's ticks are evenly spaced, and nothing fixes the later axis's domain (`yAxis[i].domain`, `domain.y` or a y `viewport`). Otherwise the first axis's ticks are read through the later axis's scale, as before. Its series can sit at a different height than in 44.x. **Migration:** to keep the 44.x position, pass that axis `domain: [min, max]`: its data's min and max, rounded outward as d3 `scale.nice()` does. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedArea`, `StackedBar` and `HorizontalStackedBar` take no `children`. In 44.x their props allowed children, but these marks never drew them. **Migration:** remove the children. To draw something inside each layer or segment, for example a gradient, return it as `children` from `areaOptions` (`StackedArea`) or `barOptions` (`StackedBar`, `HorizontalStackedBar`). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Charts that share one `transformState` now show the same window, each on its own plot area. This changes charts whose plot areas differ, for example because their y axis labels have different widths. A lone chart, and synced charts with equal plot areas, do not change. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - The charts line up at any zoom. Before, every chart drew one pixel matrix, and a left-edge difference of `d` pixels offset the content by `(zoom − 1) × d`.
  - `state.matrix` is the matrix of the first chart, in mount order, that has a layout. The other charts draw another matrix. Code in a child of another chart that reads `state.matrix` gets the first chart's pixels: read that chart's `useCartesianTransformContext()` instead, or compute the matrix from `state.window` and the chart's `chartBounds` (the migration guide has the formulas).
  - On a chart that is not that first chart, the `tx` and `ty` of `useCartesianTransformContext()` and the scales given to `onScaleChange` describe that chart's own matrix, not `state.matrix`. `kx` and `ky` are the same on every chart.
  - A pan on one chart moves the other charts by the same fraction of their own plots, not by the same pixels. A pinch keeps the point under the fingers on the pinched chart; the other charts zoom about the same fraction of their own plots.
  - A write to `state.matrix` is read on the plot area of the first chart that has a layout. When that chart unmounts or loses its layout, the chart writes `state.matrix` again for the next chart's plot area, with no gesture. A Reanimated animation on `state.matrix` that runs across that moment jumps; on synced charts use `setViewport` or `resetViewport` with `animate`.
  - When every chart on a state unmounts and a chart with another plot area mounts on it, the new chart shows the window the state had. Before, it drew the old pixel matrix.

  **Migration:** in a child of a chart that is not the first, read `useCartesianTransformContext()` instead of `state.matrix`, or compute the matrix from `state.window` and that chart's `chartBounds`. To animate synced charts, use `setViewport` or `resetViewport` with `animate`.

- Explicit `tickValues` are all drawn when the axis has no `tickCount`, on `xAxis`, each `yAxis` entry and `axisOptions`. In 44.x a list longer than 5 was thinned to the default `tickCount` of 5. A `tickCount` you set still thins the list, and `tickCount: 0` still hides the ticks. The render-function `xTicks` and `yTicks` change the same way. **Migration:** set `tickCount: 5` to keep the 44.x thinning. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `useCartesianTransformContext` and `onScaleChange` on a `CartesianChart` with a transform now update when the axes need a new set of ticks (the view has moved more than a quarter of its width or height, or its visible span has changed by more than 10%, since the last set) or the plot area is resized, and once more when the view comes to rest, instead of every frame (#521). They lag while the view moves and are exact once it stops: after a gesture and any glide, snap or spring-back that follows, after an animated `setViewport`, and after a write to `state.matrix`, also one a Reanimated animation makes. **Migration:** for values that follow the view every frame, read `state.window` or `state.matrix` from `useChartTransformState` on the UI thread. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `ChartTransformState` has two new required fields, `window` (the visible part of the plot per axis, as fractions of the unzoomed plot) and `phase` (`"idle"`, `"gesturing"` or `"settling"`). A transform state built by hand, without `useChartTransformState`, must now include both as shared values: without them it fails to typecheck and throws at runtime. `origin` and `offset` are deprecated and no longer written. **Migration:** add `window` and `phase` shared values to a transform state built by hand, and read `window` or `state.matrix` instead of `origin` and `offset`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A y domain you give is no longer rounded to "nice" values. Bounds from `domain.y`, `yAxis[i].domain`, or the extent of `yAxis[i].tickValues` are now used exactly, so `domain={{ y: [3, 97] }}` draws 3 to 97 instead of 0 to 100 (#181). Each end is decided on its own, from `domain.y`, then `yAxis[i].domain`, then the `tickValues` extent, then the data (so `yAxis[i].domain: [0]` with `tickValues` up to 120 runs from 0 to 120, where before the upper end came from the data): with `domain={{ y: [0] }}` the lower bound stays 0 and the upper bound, taken from the data, is still niced. Domains taken entirely from the data are niced as before. An end the chart has to replace is still niced: both ends of a single-value domain, and an end a log axis cannot place (0, or an end whose sign differs from the other). Horizontal charts are unchanged. **Migration:** if you relied on the rounding, pass the rounded bounds yourself (for example `domain={{ y: [0, 100] }}`), or drop the bound you want rounded so it comes from the data. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A `CartesianChart` with no `yAxis` and no `axisOptions` no longer draws y grid lines, as the docs say. In 44.x it drew grey horizontal grid lines at the default ticks anyway, also when only `xAxis` was set. **Migration:** add `yAxis={[{}]}` to keep the grid. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

### Minor Changes

- Set the scale type per axis, including time scales for dates on the x axis (#384, #591). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `xAxis.scale` takes `"linear"`, `"log"`, `"time"` or `"utc"` (exported as `XAxisScaleType`), and each `yAxis[i].scale` takes `"linear"` or `"log"`, so one y axis can be log while another stays linear. They take precedence over `axisOptions.axisScales`, which is deprecated but keeps working: replace `axisScales: { xAxisScale, yAxisScale }` with `xAxis.scale` and `scale` on each y axis. On a horizontal chart, `xAxis.scale` sets the value axis and `yAxis[i].scale` is ignored.
  - `"utc"` (recommended) and `"time"` place x values by time instead of by index. The x column may hold `Date`s or epoch milliseconds; the data is sorted by time, and a single value spans a day each side. `"utc"` puts ticks on UTC calendar boundaries and gives the same result on every device; `"time"` uses the device's time zone, so ticks and labels follow local days and summer time. If any x value is not a valid `Date` or a finite number, the x values keep their input order and index spacing, as a `Date` column does without a time scale, and the chart warns in development; the default labels keep the time format. Time scales apply to vertical charts; on a horizontal chart they are ignored with a development warning.
  - Without a `formatXLabel`, a time axis labels its ticks with the time scale's default format ("March", "Mar 08", "06 PM", "2026"); `formatXLabel` receives a `Date` for a `Date` column. Press state and `points` hold epoch ms on the UI thread; read a date on the JS thread with `new Date(ms)`.
  - `domain.x`, `viewport.x`, `xAxis.tickValues` and `transformConfig.panBounds.x` accept `Date`s as well as numbers. `domain.x`, `viewport.x` and `transformConfig.panBounds.x` are compared by value, so inline `new Date(…)` in them does not reset the chart on re-render. Values read back (`state.window`, `onScaleChange`, render args) stay numbers. The `viewport` prop's type is exported as `ViewportInput`. Mixing `Date`s and numbers in one x column is meant for time scales; without one, a column with any `Date` labels every value as a `Date`.
  - Charts that set no `scale` render as before.

  Thanks to @denniske for #683, whose numeric-milliseconds design this follows.

- Add axis tick marks and a fixed y axis label column. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `xAxis` and `yAxis` accept `tickLength`, `tickPosition` (`"outset"`, `"inset"` or `"cross"`, exported as `AxisTickPosition`), `tickWidth` and `tickColor`. A positive `tickLength` draws a mark at each tick, independent of the grid lines (`lineWidth: 0` keeps them). Outset ticks are reserved and push outset labels out; inset ticks push inset labels in; cross ticks do both with half their length. Ticks follow pan and zoom and hide past the plot edges. The default `tickLength: 0` draws none, so existing charts are unchanged.
  - `yAxis[i].labelWidth` reserves a fixed outset label column instead of the widest label, even when the axis has no labels, so charts placed one above another with different label lengths line up. Wider labels overflow away from the plot; inset labels are unaffected.

- Add `categoryLayout?: "point" | "band"` to `CartesianChart` (#546, #679). The default, `"point"`, is unchanged: the first and last values sit on the plot edges, so their bars are cut in half. With `"band"`, each value on the `xKey` axis (the category axis on screen y for a horizontal chart) gets a band one step wide, and the bars at the ends are whole: ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - The step is one category on a categorical axis, and the smallest gap between values on a numeric, time or utc axis. Each domain end the chart derives (from the data or from `tickValues`) widens by half a step; an explicit `domain.x` end is kept as given. A single value keeps today's domain and its band is the whole plot.
  - `Bar`, `StackedBar`, `HorizontalBar`, `HorizontalStackedBar`, their path hooks and `useBarWidth` take `(1 - innerPadding)` of the step; `BarGroup` and `HorizontalBarGroup` take `(1 - betweenGroupPadding)` of it as the group slot; `Candlestick` takes `candleRatio` of it. An explicit `barWidth` (or `candleWidth`) wins, then `barCount` (or `candleCount`), then the band. Bars stay centred on their points, and a static `viewport` zoom widens the bands with it. `getBarWidth` has no chart context, so it keeps point layout; use `useBarWidth` inside the chart.
  - `transformConfig.panBounds: "data"` reaches the outer edges of the end bands, so they pan fully into view.
  - Lines, areas and scatter points sit at the band centres, which lines them up with the bars in a combined chart.
  - A log or factory x axis has no uniform step: it keeps point layout, with one development warning.

- Add `baseline?: number` to `Bar`, `HorizontalBar`, `BarGroup` and `HorizontalBarGroup`, and as a trailing argument of `useBarPath` and `useHorizontalBarPath` (#502). It is in value-axis data units and defaults to 0, so charts that do not set it are unchanged. Each bar spans from the baseline to its value, and the rounded corners go on the end away from the baseline. Horizontal bar labels, and `"left"`/`"right"` labels on vertical bars, measure from it. The baseline does not change the domain, and stacked bars still stack from 0. A baseline the value axis cannot place (for example 0 on a log axis, or a value a custom scale maps to a non-finite pixel) falls back to the plot edge at the value-axis domain minimum. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  To start bars on the first y axis at the bottom of the plot whatever the domain, pass `baseline={yScale.invert(chartBounds.bottom)}`.

- `BarGroup.Bar` accepts `blendMode`, `opacity` and `antiAlias` as well as `color`, as `HorizontalBarGroup.Bar` does. It always passed them to its path; only its type rejected them. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Bar labels know which bar they label (#587, #528): ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `formatLabel` on `Bar` and `HorizontalBar` labels receives a second argument, a `BarLabelContext`: `datumIndex` (the index in `points`), `seriesIndex`, `xValue` (the datum's `xKey` value, epoch milliseconds for a `Date` column) and, on range bars, `lowerValue`. One-argument formatters keep working.
  - `BarGroup.Bar` and `HorizontalBarGroup.Bar` take `labels`, with the same shape as `Bar`'s. Each label is centred on its own bar, and `seriesIndex` is the child's order in the group.
  - `BarLabelConfig` and `BarLabelContext` are exported from the package root.

- Choose how a press, hover or tap finds its datum on a Cartesian chart (#460). Two optional settings, with types `ChartHitMode` and `ChartTapTarget`: ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  `chartPressConfig.hitMode` sets the rule for a press, hover and tap:

  - `"category"` (the default): the nearest category along the category axis, as before.
  - `"nearest"`: the nearest point of any y key, by distance on screen. Points sit where `points` places them, not at a stacked mark's drawn position. `yIndex` is the series that was hit. Under a zoom that differs on x and y, the distance is measured in screen px.

  `chartPressConfig.tap.target` sets what a tap must hit. Unset, a tap finds what `hitMode` finds.

  - `"lane"`: the drawn bar, candlestick or scatter point whose extent along the category axis holds the tap, so a tap above a short bar selects it. A tap between marks misses.
  - `"mark"`: inside a drawn bar, candlestick or scatter point only, so a tap above a short bar misses. A scatter point is a circle for every point shape; under `transformConfig.geometry: "fixed"` its radius stays in screen px.

  The press and hover never miss, so `tap.target` changes only taps. The two settings combine: `{ hitMode: "nearest", tap: { target: "mark" } }` scrubs to the nearest point, and a tap selects only on a drawn mark. Only `Bar`, `StackedBar`, `BarGroup`, their horizontal variants, `Candlestick` and `Scatter` are tap targets; lines, areas, labels, custom children and custom marks drawn with the path hooks (such as `useBarPath`) are not.

  `tap.maxDistance` is the largest distance in screen px from the tap to what it finds: along the category axis for `"category"`, to the point for `"nearest"`, to the nearest lane edge for `"lane"`, and to the mark's outline for `"mark"`. It defaults to no limit, and to 0 with a `target`. A negative or `NaN` value uses the default.

  `yIndex` follows `hitMode`. A tap selection keeps the stacked bar segment or, in `"nearest"` mode, the series under the tap as `yIndex`, also after a layout or `hitMode` change. A `BarGroup` member or a `Scatter` point reports the `yIndex` that `hitMode` gives, which is not always its own series. With `tap.target: "mark"` and the default `hitMode`, a tap on another series' segment of the selected stacked bar selects that segment; a tap on the selected segment clears it.

  In development the chart warns once for a tap with a `target` that finds no tap target, for a negative or `NaN` `maxDistance`, for an unknown `hitMode` (it then uses `"category"`), and for an unknown `tap.target` (taps then use `hitMode`).

- Cartesian charts can hold a selection that outlives the press (#253, #503, #317, #269, #281): ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `ChartPressState` has `isSelected`: the state holds a selection. When no finger drives it, the state shows its selected category (inactive, with `matchedIndex`, the x and y values and positions of that datum). A press on a selected state previews another category and returns to the selection when it ends. A data change keeps the selection on the same x value, the same occurrence when values repeat, and clears it when that value is gone. A selection made before the chart has data (`initialSelectedIndex`, or `select` on empty data) waits for it: `isSelected` is true and `matchedIndex` is that index, with the initial values; data then shows it, or clears it and warns once in development when the index is out of range. An index that can never be a data index (negative, not an integer, `NaN` or infinite) selects nothing and warns once in development, with or without data.
  - `useChartPressState(initialValues, options)` takes `initialSelectedIndex` (a data index, shown once the chart has data; read once, like `useState`'s initial value) and `onSelectionChange(index | null)`, called on the JS thread when the selection changes. It also returns `isSelected`. The options type is exported as `ChartPressStateOptions`.
  - The chart's `actionsRef` and `ref.actions` have `select(state, index)` and `clearSelection(state)`. Called with a state that is not one of the chart's `chartPressState`, or with an index that is not a data index, they do nothing and warn once in development.
  - `chartPressConfig.tap` (`true` or `{ maxDistance }`) selects a category with a quick tap (one finger, moved at most 10 px) inside the plot area. The selection keeps the stacked bar segment under the tap as `yIndex` (-1 above the bar), also after a layout change. A tap on the selected category, outside the plot area, or further than `maxDistance` from the nearest category along the category axis clears the selection. Off by default.
  - `chartPressConfig.selectOnRelease` makes a press end by selecting the last category it showed, instead of returning to the previous selection. Off by default.
  - `chartPressConfig.hover` makes a mouse or trackpad pointer over the chart drive its first press state as a press would, and leaving the chart return it to the selection. A press wins while it is down; when it ends, the pointer drives the state again. On by default on the web when the primary pointer can hover (a mouse or trackpad); off in phone browsers and on native.
  - `CartesianActionsHandle` without a press state type is now an object with no press methods instead of `never`. With a press state whose `x` is a string, it now has the press actions; it was `never` before, so `handleTouch` could not be called on such a chart's handle.

  `ref.actions` methods called from JS run on the UI thread, so press state values read right after the call are not yet updated. What `handleTouch` and the new `isSelected` field change for existing code is under the major changes.

- `xAxis.scale` and `yAxis[i].scale` accept a factory for any numeric continuous d3 scale, next to the presets: `scale: () => scaleSqrt()`, `() => scaleSymlog().constant(10)`, `() => scalePow().exponent(0.5)` or `() => scaleLog().base(2)` (#328). A factory replaces the axis's preset and `axisOptions.axisScales`. The chart still owns the domain (including empty and single-value data), nicing of data-derived y ends (when the scale has `nice`), the range, `domainPadding`, the viewport and pan and zoom; it works on copies with `clamp` turned off, so the factory may return a shared instance. Your scale owns the transform and its `ticks(count)`, which the axis draws when no `tickValues` are given; a generated tick the scale's `tickFormat` leaves unlabeled is dropped. The scale must map values through a strictly monotone transform and then affinely onto the range, as every d3 continuous scale except `scaleRadial` does (a `scaleRadial` axis draws its ticks away from the marks after a pan or zoom: use `scaleSqrt`); time, band, ordinal, quantize and sequential scales are type errors, and a factory that fails a runtime check (for example `scaleIdentity`) falls back to linear with a development warning. A factory that cannot place 0 (for example `scaleLog()`) takes the `"log"` preset's domain rules on every axis and orientation, including its fallback for a domain or viewport end at 0 or across 0. A scale that cannot extend its domain over `domainPadding` (its `invert` is not finite at the plot edge) leaves the padding empty, with a development warning. A factory is ignored, with a warning, on a non-numeric x column (use `"utc"` or `"time"` for `Date`s) and on the y axes of a horizontal chart. Presses on a factory value axis invert through a table sampled every half pixel (coarser on plots wider than 2048 px). On a secondary y axis without `tickValues`, the primary axis's ticks are drawn through the secondary scale, so a nonlinear secondary next to a linear primary gets unround labels: give it `tickValues` or `formatYLabel`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Export the types the docs name in signatures and prop tables from the package root: `AreaRangePointsArray`, `StackedAreaPath`, `UseStackedAreaPathsArgs`, `CustomizablePathProps`, `PieSliceAngularInsetData`, `PieLabelRenderArgs`, `PathAnimationConfig`, `AxisLabelPosition`, `InputFieldType`, `GestureHandlerConfig` and `ChartTransformStateConfig`. They were not exported. The docs called two of them `UseStackedAreaPathArgs` and `LabelPosition`; they are exported as `UseStackedAreaPathsArgs` and `PieLabelRenderArgs`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Keep marks the same size on screen while you zoom with `transformConfig.geometry: "fixed"` (#510, #540). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `"scale"` (the default) draws marks under the pan and zoom transform as before, so stroke widths, point sizes and corner radii grow with the zoom.
  - `"fixed"` maps each mark's geometry through the transform instead, so positions and bar extents follow the zoom while stroke widths, `Scatter` point radii and bar corner radii stay in screen pixels, also under a zoom that differs on x and y. It covers `Line`, `Area`, `StackedArea`, `AreaRange`, `Scatter`, `Bar`, `BarGroup`, `StackedBar`, `Candlestick`, `HorizontalBar`, `HorizontalBarGroup` and `HorizontalStackedBar`. `minBarLength` and `minBodyHeight` are applied before the transform, so they follow the zoom like the bar and candle extents.
  - Bar labels (`labels`) keep their font size and their offset from the bar under `"fixed"`. Axis labels keep their size under both settings, as before.
  - Under `"fixed"`, a shader or gradient on a mark (for example a `LinearGradient` child) is placed in screen space, so the marks pan through it; under `"scale"` it moves and stretches with them.
  - Custom children of the chart stay under the transform under both settings.
  - With no transform, `"fixed"` draws exactly what `"scale"` draws. Only the scale and translation of the transform matrix are used.
  - `"fixed"` adds little UI-thread time per frame. Bar labels under `"fixed"` cost more on the JS thread: with 300 labelled bars, each React commit took 2.3 to 2.8 times as long as under `"scale"` in our measurements.

- Add follow mode for streaming data: `useChartFollowState({ span, delay })` returns a transform state whose view follows a growing series. On every frame, on the UI thread, the view moves so that it shows `span` of x and its right edge runs `delay` behind the newest x, at the rate the data arrives. A data commit never moves the view: the x scale is set once from the first data, so the points already drawn keep their places, and the chart scrolls between samples instead of jumping. After a gap in the data, or when the newest x goes back, the view eases to the live edge. A pan, a pinch, a `setViewport` with `x` or a write to `matrix` pauses follow mode. `resume()` eases back to the live edge at the current zoom; `resetViewport()` goes back there at the width of `span`. The hook also returns `isFollowing` (React state, for a "Back to live" button) and `pause()`; `state.follow.following` is the same flag as a shared value. Works on vertical charts with a numeric x on a linear scale, or a date or numeric x on a time or utc scale; other charts ignore it. When no chart on the state can follow any more, for example because its x values became categories, `resetViewport()` shows the unzoomed chart. New types `ChartFollow` and `ChartFollowConfig`, and an optional `follow` field on `ChartTransformState`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Add `binData(values, options?)` for histograms, with the types `HistogramBin` and `BinDataOptions` (#395). It bins numbers as d3-array's `bin` does. By default it makes nice, uniform bins over the niced extent of the values, with a bin count from Sturges' formula. `thresholds` (a bin count, or the edges between bins) and `domain` (the range to bin) are each optional; values outside `domain` are dropped. Each bin includes its lower edge and excludes its upper one, except the last, which includes both; non-finite values are dropped. Each bin has `x0`, `x1`, its centre `x`, `count` and `values`. Chart it with band layout and no padding so the bars touch: ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  ```tsx
  <CartesianChart
    data={binData(values)}
    xKey="x"
    yKeys={["count"]}
    categoryLayout="band"
  >
    {({ points, chartBounds }) => (
      <Bar points={points.count} chartBounds={chartBounds} innerPadding={0} />
    )}
  </CartesianChart>
  ```

- Add `minBarLength?: number` (pixels, default 0) to `Bar`, `HorizontalBar`, `BarGroup` and `HorizontalBarGroup` (#320). A bar shorter than this is drawn `minBarLength` long from its base toward its value's side, so small values stay visible and a `tap.target: "mark"` tap hits the bar as drawn. A value equal to its base (the `baseline`, 0 by default) grows toward larger values: up, or right on a horizontal chart, unless the value domain is inverted. Null values still draw nothing, range bars grow from their lower end, and labels sit on the drawn end. Stacked bars do not take it. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Pie.Chart` takes `cornerRadius` (pixels, default 0) to round every slice corner. Each corner is clamped to half the ring's thickness and, on a slice narrower than a half circle, to what the slice's angle allows, so narrow slices stay valid shapes. A pie (no `innerRadius`) rounds only its outer corners, a full ring or disc has no corners, and corners combine with `padAngle`. `PieSliceData` gains an optional `cornerRadius`. Charts without `cornerRadius` draw exactly as before. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Pie.Chart` takes `padAngle` (degrees, default 0): a gap between neighbouring slices, taken out of each positive slice's slot, half at each end (#537). On a partial `circleSweepDegrees` the first and last slices are inset the same way, so each end of the sweep also shows half a gap. The drawn angles stay proportional to the values (as in d3's pie), the gap edges are radial, and a pad larger than the sweep allows is clamped. With fewer than two positive slices there is no pad. `PieSliceData` gains an optional `padAngle`; `startAngle`, `endAngle` and `sweepAngle` remain the slice's slot, so `Pie.Label` stays at its middle, `Pie.SliceAngularInset` draws at the gap middles, and a press in a gap selects the slice whose slot holds it. Charts without `padAngle` draw exactly as before. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Add `usePolarChartContext()` for children of `PolarChart` (#519). It returns `{ canvasSize }` (type `PolarChartContextValue`): the size the chart's canvas lays out with, so custom Skia drawing and overlays inside a pie or donut can position themselves. It throws outside a `PolarChart`. The value keeps its identity while the size is unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `PolarChart` takes a `ref`, as `CartesianChart` does. It receives `{ canvas, actions }` (type `PolarChartRef`): the Skia canvas ref, for snapshots (`null` in headless mode), and the chart's actions. From JS, prefer `ref.actions`; a shared-value `actionsRef` is still the way to call the actions from a worklet. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  `PieSliceData` has an optional `index`: the slice's index in `data`, the same index a polar press state's `matchedIndex` reports. `Pie.Chart` sets it on every slice, and its render function types it as a `number`, so a highlight can compare `slice.index === state.matchedIndex.value` instead of labels. It is optional so that slices built by hand still type-check.

- Add `transformConfig.momentum` and `transformConfig.overscroll: "rubberBand"` to `PolarChart`, with the same behaviour as on `CartesianChart`: a flick keeps the chart gliding until it slows or reaches a pan bound, and a pan past a bound is resisted and springs back. Both need the pan; `momentum` with the pan disabled warns in development and is ignored. Snapping stays Cartesian-only. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Press and scrub on pie and donut charts (#252, #524, #622). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `usePolarPressState()` returns `{ state, isActive, isSelected }`; the `PolarPressState` type is exported. Pass `state` (or an array of states, one per finger) to `PolarChart`'s new `chartPressState` prop. While a finger is down, `state.matchedIndex` and `state.value` hold the slice under the finger's angle from the centre, `state.angle` (degrees, 0 at 3 o'clock, clockwise) and `state.radius` hold the pointer, and `state.centroid` holds the slice's mid-angle, mid-radius point for placing a tooltip. `radius` and `centroid` are canvas pixels before the pan and zoom transform. Values stay after release; only `isActive` drops. A data change resets them, unless the state holds a selection.
  - The slice is chosen by angle, so a press anywhere on a slice's spoke counts, inside the hole or past the edge too. A slice with a value of 0 or less is never chosen. With several `Pie.Chart`s in one `PolarChart` (rings), the ring nearest the press radius is used. Where rings overlap, the press takes the lower ring in draw order and a tap the topmost, also after a ring remounts.
  - `PolarChart` also takes `chartPressConfig` (`{ pan }`, as on `CartesianChart`; by default the press activates after a 100 ms long press), `customGestures` and `gestureHandlerConfig`.
  - Charts without `chartPressState` get no press gesture, and render and handle gestures as before.

- Polar charts can hold a selection that outlives the press, like Cartesian charts: ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `PolarPressState` has `isSelected`: the state holds a selection. When no finger drives it, the state shows its selected slice (inactive, with `matchedIndex` and `value`, and `angle`, `radius` and `centroid` at the middle of the slice on the first ring that draws it). A press on a selected state previews another slice and returns to the selection when it ends. A data change keeps the selection on the same `labelKey` value, and clears it when that label is gone. A selection made before the chart has data waits for it: `isSelected` is true and `matchedIndex` is that index, with every other value 0; data then shows it, or clears it and warns once in development when the index is out of range. An index that can never be a data index (negative, not an integer, `NaN` or infinite) selects nothing and warns once in development, with or without data.
  - `usePolarPressState(options)` takes `initialSelectedIndex` and `onSelectionChange(index | null)`, and returns `isSelected`.
  - `PolarChart` takes `actionsRef` (a ref object or a shared value), which receives `select(state, index)` and `clearSelection(state)`; the new `PolarActionsHandle` and `PolarActionsRef` types describe it. Called with a state that is not one of the chart's `chartPressState`, or with an index that is not a data index, they do nothing and warn once in development.
  - `chartPressConfig.tap: true` selects a slice with a quick tap. A tap hits the slice as drawn: the donut hole, pad gaps, rounded-off corners and the outside miss and clear the selection, as does a tap on the selected slice. The press itself still follows the angle. Off by default.
  - `chartPressConfig.selectOnRelease` and `chartPressConfig.hover` work as on `CartesianChart`. `selectOnRelease` is off by default; `hover` is on by default on the web when the primary pointer can hover. Hover hits the slice as drawn, as a tap does: in the hole, a pad gap or outside the pie it leaves the slice, `isActive` turns false and the state shows its selection, if any.

  `actionsRef` methods called from JS run on the UI thread, so press state values read right after the call are not yet updated. What the new `isSelected` field changes for a press state built by hand is under the major changes.

  With `transformState` and pinch enabled, a second finger that lands before the press activates now fails the press so the pinch can start, as on `CartesianChart`.

- Add `transformConfig` to `PolarChart`, as on `CartesianChart`, for charts with a `transformState`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `pan` (enabled, dimensions and activation options) and `pinch` (enabled and dimensions) configure the pan and zoom gestures.
  - `zoomLimits` limits the scale factor per screen axis relative to the unzoomed chart, for example `{ x: { min: 1, max: 4 }, y: { min: 1, max: 4 } }`.
  - `panBounds: "canvas"` stops a pan at the canvas edges, and centres a view zoomed out past the canvas. A polar chart has no data units, so the Cartesian `[min, max]` and `"data"` pan bounds do not apply.
  - Limits apply to gestures and to writes to `transformState.matrix`. Charts without `transformConfig` behave as before.

- Export `CartesianChartProps`, `PolarChartProps`, `ChartTransformState`, `ChartPressStateInit`, `ViewportMoveOptions`, `AxisScaleType`, and the axis and frame config types as `XAxisConfig`, `YAxisConfig` and `FrameConfig`. `setViewport` takes a `ViewportInput`: a `Date` is accepted on `x` only, and `y` takes numbers in the first y axis's units. A chart's `ref` accepts `CartesianChartRef<typeof state>` as well as `CartesianChartRef<typeof state | undefined>`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Add `lowerPoints?: PointsArray` to `Bar` and `HorizontalBar` for range (floating) bars (#529). Pass a second `points` series, such as `points.low`: each bar spans from its `lowerPoints` value to its `points` value, in either order, with the rounded corners at the `points` end. A null on either side draws no bar and no label, `baseline` is ignored while `lowerPoints` is set, and a length mismatch logs a development warning each time the counts change. Label formatters receive the lower value as `context.lowerValue`, and labels measure from the bar itself: on a vertical bar, `top` sits at its `points` end, `bottom` at its lower pixel edge and `left`/`right` at its middle; on a horizontal bar, `left` and `right` sit at its two ends and `top`/`bottom` at its middle. Bar groups do not take `lowerPoints`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `CartesianChart` takes a readonly array in `data`, and readonly tuples in `domain`, `viewport`, `transformConfig.panBounds` and its ref's `setViewport` action, so these inputs typed `readonly` or written `as const` need no cast. Rows written `as const` give literal x types, which a press state from `useChartPressState` does not match; with a press state, type the rows (`const DATA: readonly Row[] = …`). The new `ChartTransformConfig` type names `CartesianChart`'s `transformConfig` prop, for a config declared outside JSX. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  Readonly arrays also work in `yKeys`, `xAxis.tickValues`, `axisOptions.tickValues`, the `yAxis` list and each entry's `yKeys`, `tickValues` and `domain`, `PolarChart`'s `data`, the pan and pinch options of `transformConfig` (`dimensions` and the offset ranges), and the pan options of `chartPressConfig` (the offset ranges and `simultaneousWithExternalGesture`). Code that reads these fields back from a typed config, such as a `ChartPressPanConfig`, gets readonly arrays.

- Add `selectAt(state, x, y)` to the `CartesianChart` actions (`ref.actions` and `actionsRef`). It selects what a press finds at a canvas point, on one of the chart's press states, and writes the hit into any other press state without selecting. `handleTouch` is deprecated: it does the same as `selectAt` and warns once in development. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedArea` now applies `connectMissingData`. In 44.x the prop was typed but ignored. With `connectMissingData`, a missing value between two present values of its layer takes the value on the straight line between them, and the layers above sit on that bridged height. Leading and trailing missing values stay open. `useStackedAreaPaths` takes the same `connectMissingData` option. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Export the `PanTransformGestureConfig` and `PinchTransformGestureConfig` types, the shapes of `transformConfig.pan` and `transformConfig.pinch`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Add `setViewport` and `resetViewport` to `CartesianChart`'s `actionsRef` and `ref.actions`, with or without a press state, and `resetViewport` to `PolarChart`'s `actionsRef`. `setViewport({ x, y })` takes a window in data units, converted through the chart's scales as `transformConfig.panBounds` are (a `Date` on `x` is taken as its epoch ms; `y` takes numbers, in the first y axis's units); an omitted axis keeps its window, and bounds and zoom limits still apply. `resetViewport()` returns to the unzoomed chart (the `viewport` prop's window, when set). Pass `{ animate: true }` to ease there over 300 ms, or `{ animate: { duration } }`. During a pan or pinch on the chart, or on another chart that shares its `transformState`, the move applies at once and the gesture goes on from it. Both need a `transformState`; without one they warn in development and do nothing, and so does `setViewport` for a reversed or non-finite window or before the chart is laid out. Called from JS, through `ref.actions` or `actionsRef`, they move the view on the UI thread, so the transform state shows the new view only after the call returns. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Add pan bounds and zoom limits to `CartesianChart`'s `transformConfig`, and expose the viewport on the transform state. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - `transformConfig.panBounds` limits panning per axis to a range in that axis's data units (converted through the chart's scales, so log scales work) or to `"data"`, the extent of the plotted points. Bounds never move the unzoomed chart: a pan stops at the bound or at the edge of the unzoomed plot, whichever is further out, and only a view zoomed out past both is centred on the bounds.
  - `transformConfig.zoomLimits` limits zooming per axis with `min` and `max` scale factors relative to the unzoomed chart. A pinch that reaches a limit stops there and keeps the point under the fingers in place, unless a pan bound then moves the view.
  - `transformConfig.overscroll` sets what a pan does at a pan bound; the default, `"clamp"`, stops it there.
  - Bounds and limits apply to gestures and to direct writes to `state.matrix`. When they change while the view eases into place (a snap, a rubber-band spring-back, an animated `setViewport`), the view eases on from where it is to the new limits, without a jump, and a snap or `setViewport` keeps its target through every change. A momentum glide goes on while the view is inside the new limits; otherwise it eases into them.
  - `useChartTransformState`'s state now has `window` (the visible part of the plot per axis, as fractions of the unzoomed plot) and `phase` (`"idle"`, `"gesturing"` or `"settling"`); what that means for a transform state built by hand, and for `origin` and `offset`, is under the major changes.

  Both are opt-in; charts without them pan and zoom without limits, as before.

- Add `transformConfig.momentum` to `CartesianChart`: a released pan keeps gliding, slowing down, and stops at a pan bound (no bounce). Pass `true` for the default deceleration (0.998 of the velocity kept per ms) or `{ deceleration }`. A finger landing on the chart stops the glide where it is. Momentum is off by default; it needs the pan, and is ignored with a development warning when the pan is disabled. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  Add `transformConfig.snap` to `CartesianChart`: after a pan or a pinch ends (and after momentum), the view's left (`x`) or top (`y`) edge eases over 250 ms onto the nearest snap point, without changing the zoom. `"category"` snaps to each category (a band's start with `categoryLayout="band"`); a number snaps to multiples of that step in data units from the domain's start (ms for dates). A pan bound wins over a snap point. Snapping needs the pan on that axis, and `"category"` an axis that places its categories by index (non-numeric x values, such as strings or dates without a time scale, or the rows of a horizontal chart); a step that gives more than 10,000 snap points turns snapping off on that axis. Each case warns in development.

- Add `transformConfig.overscroll: "rubberBand"` to `CartesianChart`. A pan can go past a pan bound, resisted (the further past, the less it follows the finger, never more than one view's width or height), and springs back to the bound over 300 ms when the gesture ends. A finger landing during the spring-back holds it there. Momentum still stops at a bound, without a bounce, and zoom limits stay hard. `"clamp"` stays the default. Charts that share a `transformState` use the bounds and `overscroll` of the chart that mounted first. They all show the overshoot, and the spring-back ends inside those bounds. A tap on any of them holds the overshoot, and the spring-back goes on from it when the finger lifts; two charts panned at once both show it. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

### Patch Changes

- Start an interrupted animation from what is on screen. When new data arrived while a mark's `animate` animation (or `useAnimatedPath`) was still running, the next animation started from the old target, so the line or bars jumped to it first and then moved on. Now the next animation starts from the path or values on screen, read on the UI thread, so the motion goes on from where it is. Paths with a different number of points still switch half way through the animation. Timing and spring animations that finish before the next change are unchanged. A `decay` animation now goes on from where it stopped. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `AreaRange` now breaks cleanly where either edge has no value. Each band on either side of a gap is filled between its own upper and lower edges, so a missing upper value no longer fills the chart above the band, up to its top edge. With `connectMissingData`, each edge bridges only its own missing values. The lower edge now follows the curve the same way an area's baseline does, so step and smooth curves draw the band as d3-shape does. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Compare `CartesianChart`'s axis props by value. Inline `xAxis`, `yAxis` and `frame` objects, and an inline `axisOptions` without `axisScales`, no longer rebuild the scales and points on every render, and an inline `yKeys` array is compared by its keys, so `yKeys={["a", "b"]}` no longer does either. Functions (for example an inline `formatXLabel`) and fonts still compare by identity, so a chart with an inline callback in its axis props runs the transform on each render as before. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A `BarGroup.Bar` rendered outside a `BarGroup` now draws nothing, as `HorizontalBarGroup.Bar` already did. Before, it threw an "Invalid path" error from Skia. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `BarGroup` accepts one `BarGroup.Bar` child, and children in a condition such as `{show && <BarGroup.Bar points={…} />}`. Its `children` were typed as an array of elements, so these did not compile. They now have the same type as `HorizontalBarGroup`'s. The chart already drew them correctly. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Bar labels skip a bar that is not drawn because a log x axis cannot place its category, for example at x = 0. Its `formatLabel` no longer runs for that bar. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Bar` and `HorizontalBar` draw their labels over their bars. A label inside its bar (a `"bottom"` label, or a `"top"` label on a negative bar) or over a neighbouring bar was hidden; it is now visible. Give such a label a `color` that contrasts with the bar. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Bars on a log value axis now draw. Their default base, 0, has no place on a log scale, so in 44.x `Bar`, `HorizontalBar`, `BarGroup`, `HorizontalBarGroup` and their path hooks drew nothing there. They now draw from the plot edge at the value-axis domain minimum (the bottom, or the left on a horizontal chart, unless the domain is inverted). `StackedBar` and `HorizontalStackedBar` still stack from 0, so their first segment does not draw on a log axis. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Bar`, `HorizontalBar`, `BarGroup`, `HorizontalBarGroup`, `StackedBar` and `HorizontalStackedBar` now round the value end of each bar (or stacked segment) on an inverted value domain (such as `domain={{ y: [25, -5] }}`); in 44.x they rounded the baseline end there. The rounded end is now taken from the bar's pixels rather than the sign of its value. Charts with a non-inverted value domain draw exactly as before. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `"left"` and `"right"` labels on `Bar` center on their bar. Their middle was taken between the value end and the plot bottom, plus half the plot's top inset, so they sat low on a chart with a top inset, and beside no bar when the bar did not start at the plot bottom (a value domain that crosses 0 or lies below 0, or an inverted domain). The middle is now between the value end and the bar's base (held inside the plot), and the text is centered on it, as on `HorizontalBar`. So on every chart the text moves down a third of its font size. `"top"` and `"bottom"` labels are unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Keep category axis labels in phase under pan and zoom on a static `viewport`. After a pan by a whole number of bands, a categorical `XAxis` with `enableRescaling` no longer shifts its labels to the next category (`d f h` stays on `d f h j …` rather than `e g i`), matching the horizontal chart's category axis. A zoom that changes the visible span by more than 10% re-spaces the labels for the new density, still in phase with the first label of the `viewport` window, on both axes. After a zoom that pans past every category, either category axis (the `XAxis`, or the horizontal chart's category y axis) keeps its tick marks, label space and title where the layout reserved them. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `CartesianChart`'s `actionsRef` and `ref` now accept refs typed without a press state (`CartesianActionsHandle`, `CartesianChartRef`), so a chart without `chartPressState` can take a ref for `setViewport` and `resetViewport`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Charts with a static `viewport` now frame and tick the visible window. The frame is drawn around the plot instead of the full data domain, so it no longer runs off the canvas. Built-in y labels show only for ticks inside the plot. Each axis with a viewport generates its ticks over the window the plot shows instead of the whole domain, for every axis kind (linear, log, time and utc, scale factories, categorical) and both orientations, so a year of daily data on a 7-day viewport draws day labels where it drew none, and the label space reserved for an axis is measured from the ticks it draws. Explicit `tickValues` are unchanged. Without a viewport the only changes are that a built-in y label whose tick lies outside the plot (explicit `tickValues` beyond an explicit domain) no longer draws, and an x or y label whose tick is within float error of a plot edge is no longer dropped. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Deprecate `usePrevious`. The library no longer uses it, it reads a ref during render (against the Rules of React, so React Compiler skips it), and it will be removed in v46. If you need it, copy the hook into your app as it is, or keep the previous value in state and update it during render when the value changes (React's "storing information from previous renders" pattern). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `CartesianChart` reads an empty `yAxis` array as no `yAxis`. Before, `yAxis={[]}` type-checked but the chart threw `Cannot read properties of undefined (reading 'yScale')`. Now it draws what a chart with no `yAxis` draws. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Make the `points` render argument enumerable like a plain object: `Object.keys(points)`, `Object.entries`, spread, and `in` now list the chart's `yKeys`. `toString`, `hasOwnProperty` and `valueOf` work as on a plain object. Each series is still built on first access. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Keep a y `viewport` mapped exactly onto the plot when the data extent is not round. A y domain end taken from the data is still niced, but before the viewport mapping, so the plot no longer shrinks and leaves gaps above and below it. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Axis grid lines span the whole plot. Before, a grid line ran across the data's extent only, so with a static `viewport` that reached past the data, the grid stopped short of the plot edge. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Horizontal charts now show a built-in category label while its category is inside the plot, and keep the label inside the plot at the top and bottom edges, as x axis labels do. If that brings an edge label within 4 px of the next label, it is hidden. Before, a label on or near the top edge was hidden, such as the first category in point layout (the default) without `domainPadding.top`. A label on the bottom edge hung half below the plot, or was hidden when it had two or more lines. The same rules apply while the chart pans and zooms. Labels from a `labelRenderer` are unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Horizontal charts on a log value axis (`xAxis={{ scale: "log" }}` or `axisOptions.axisScales.xAxisScale: "log"`, with `orientation="horizontal"`) now draw without `domain.x`: the value axis domain no longer includes 0, which a log scale cannot place, so bars and points that drew nothing now draw. Horizontal stacked bars on such an axis also report the pressed segment correctly: the press read the value axis as linear, so `yIndex` could name a later segment than the one under the finger. With `domainPadding` that takes the whole plot, a press reports no segment. The first segment of a `HorizontalStackedBar` still does not draw on a log axis, because the stack starts at 0. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Emit `dist` with the automatic JSX runtime instead of raw JSX, so bundlers and tools that load `dist` without a JSX transform (webpack, Vite, Node) can parse it. Metro apps are unaffected: on iOS and Android they load `src`, and on the web Metro transforms `dist` with the app's Babel config. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Keep measured label widths for each font. A data change with the same category labels no longer measures every label again, so a category x axis that fits its labels to the plot reacts faster to new data. A new font, a new font size or a changed label text is measured again; to change a font's typeface or scale, pass a new font object. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Under a static `viewport.y` with a live pan/zoom transform, y-axis labels now fit as they do without a transform, so the chart at rest shows the same labels as a chart without one. Previously the label on the plot's bottom edge could show, and with `enableRescaling` the label on the top edge could hide. Charts without `viewport.y` are unchanged. Labels from a `labelRenderer` follow the same edge rule, so a label whose tick sits on a plot edge no longer hides under a live transform. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A log axis whose domain or `viewport` has an end at 0, or ends of different signs, now draws. The end that is not positive is replaced: by the smallest positive value the axis holds below the other end, else by a tenth of the other end; with no positive end the axis uses `[1, 10]`. This applies to x and y on vertical charts and to the value axis of horizontal charts, which drew nothing for data such as `[0, 5, 10]`; there the 0 datum is a gap (`null`), as a vertical y value the scale cannot place already was. A y axis whose data includes 0 now spans its positive values instead of `[1, 10]`, so values above 10 are no longer drawn outside the plot. A y axis whose ends are both negative now draws, as a horizontal chart's value axis already did. The chart logs a development warning when it replaces an end, once per axis for the domain and once for the viewport. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A log axis with a single value now spans a decade either side of it and keeps its sign. Near the ends of the number range, where a decade on one side cannot be represented, the axis ends at the value on that side. A single x value on a log axis spanned one unit either side before, so a negative value close to 0 was replaced by a positive domain and not drawn. A y axis with one negative value no longer runs in the opposite direction to one with two. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Compare user-supplied objects in bar marks by value. An inline `roundedCorners` object, inline `points` and `colors` arrays on `StackedBar` and `HorizontalStackedBar`, and the points `BarGroup` and `HorizontalBarGroup` collect from their bars no longer rebuild the bar paths or restart the path animation on every render. `StackedBar` with no `barOptions` and `StackedArea` with no `areaOptions` also keep their paths over a render with no prop change. An inline `candleColors` object on `Candlestick` no longer rebuilds the candle paths. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Animate `monotoneX` lines and areas smoothly when data contains a point identical to the one before it. d3's monotoneX curve skips such points, which changed the path's segment count and made animated paths snap instead of morph. The `monotoneX` curve now keeps a command for each of them, so a line or area of n points always has the commands of one with n distinct points: two points draw a line, and three or more draw cubics, also when only two of them differ (the straight segment between them is drawn as a cubic). A repeated point is a zero-length segment, except a repeat of the first point: it splits the first segment into equal parts, because Skia draws the cap and join of a zero-length first segment the wrong way. Saved SVG strings of paths with repeated points change. Paths without repeated points are unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A y value that is `NaN` or infinite no longer changes the domain the chart derives from the data. Before, one such value made the whole axis fall back to the empty-data domain, so the valid values were drawn outside the plot. The value is now a gap, and the domain comes from the finite values. This applies to y axes and to the value axis of horizontal charts. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `onScaleChange` no longer fires again when a chart under a non-identity `transformState` re-renders with unchanged scales. It compared the last base scales with the rescaled ones, so every effect run reported again, and an inline callback that set state could re-render without end. It now compares the rescaled domain and range by value with the last ones it reported, their outputs at three points inside the domain, and their ticks, both by default and at the axis's `tickCount`, so a scale change that keeps the domain and range (for example `yAxis[0].scale` from `"linear"` to a sqrt factory under a fixed `domain.y`, or a log factory's base from 10 to 2) still reports. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Leave the unit test files out of the published package, which makes it about a third smaller (#100). ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Compare `CartesianChart`'s `padding` and `domainPadding` by value. An inline `padding={{ left: 8 }}` or `domainPadding={{ left: 10, right: 10 }}` no longer runs the data transform again, rebuilds the points and paths, or restarts path animations on every render. `domain`, `viewport`, and `transformConfig.panBounds` and `zoomLimits` are compared by value too. To change any of these props, pass a new object: the chart does not see an object changed in place. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A chart whose `transformConfig.pan.dimensions` is only `"x"` no longer blocks a parent `ScrollView`: a one-finger vertical drag that moves more than 10 px fails the pan and scrolls the parent, and a horizontal drag still pans the chart once it moves 10 px. A `"y"`-only pan does the same for a horizontal drag. With the pinch enabled, a second finger keeps the pan, so a pinch that drifts across the axis still zooms. Set `activeOffsetX` and `failOffsetY` (or `activeOffsetY` and `failOffsetX`) in the pan config to choose other distances. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `useStackedBarPaths` and `useHorizontalStackedBarPaths` compare an inline `colors` array by value, Skia colors included, so it no longer rebuilds the bar paths on every render. The path hooks (`useStackedAreaPaths`, `useStackedBarPaths`, `useHorizontalStackedBarPaths`, `useBarGroupPaths` and `useHorizontalBarGroupPaths`) use the points arrays you pass as they are, as in 44.x: a new array rebuilds the paths, so slices and copies made while rendering draw the current data. To keep the paths over a render that does not change the data, pass the same array, for example from `useMemo`. The marks (`StackedArea`, `StackedBar`, `BarGroup` and their horizontal forms) compare an inline list of the chart's layers layer by layer. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A pie or donut with a single value now draws its full circle at any `startAngle`. Before, at many start angles off the axes, a lone value drew only the hole of a donut (either direction) or nothing at all for a counterclockwise pie. A slice that sweeps within a hair of 360° without being a full circle (for example one value next to a tiny one) no longer disappears at some start angles either. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Pie.Chart`: an `innerRadius` that does not parse as a finite number now draws a full pie and warns once in development, instead of passing `NaN` to the slice paths. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Pie.Slice animate` now tweens each slice's angles and radii and rebuilds its path every frame, instead of morphing paths that snap halfway when a slice's angle changes (#632). A new target starts from the frame on screen. Slices are matched by index: a slice at an index added after the chart's first render grows in from zero width at the end of the previous sweep (from `startAngle` when the chart had no data yet) while its neighbours make room, and a slice whose index is removed disappears at once. A spring that overshoots never makes a radius negative or the hole wider than the slice. Labels still jump to their new positions. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Pie.Chart` gives every slice a string `label`. A number label, which `labelKey` allows, is now drawn as its text and centred like any other label, and `slice.label` is a string. Before, the number reached the text measuring as a number: on the web it measured 0 wide, so the label sat off centre. `slice.value` is the number the layout uses: a `null` value reads 0, as the layout and the polar press already read it. With untyped data, a label that is not a string or a number reads as its text, and a colour that is not a Skia colour draws black. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Fix `Pie.Chart` edge cases. A single value over a partial `circleSweepDegrees` (a gauge) now draws as a partial arc instead of an inverted full circle, and data whose values sum to zero gets empty slices instead of `NaN` angles. Slice paths are no longer rebuilt on every parent render while `data` keeps its identity, and slice animations no longer restart on a render that leaves the slices unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `Pie.Slice`'s `label` prop draws the slice's label. It was typed but never read, so only a `Pie.Label` child drew a label. It takes the props of `Pie.Label` (`font`, `radiusOffset`, `color`, `text`, `children`); a `Pie.Label` child replaces it. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Make chart presses robust to data changes and multiple fingers. A chart's press states are now owned by one state machine on the UI thread instead of being written from both the gesture and a JS effect (`handleTouch` on a press state that is not one of the chart's still writes it directly): ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - A press stays active when `data` changes while you scrub; the press re-reads the point under the finger instead of resetting (#561).
  - `isActive` can no longer stay `true` after a finger lifts or is cancelled before the press activates (#656).
  - With several press states, each finger keeps its press state for as long as it is down; when one lifts, its press state goes to the next new finger instead of shifting between fingers.
  - A press re-reads its point when the chart's layout or pan/zoom transform changes mid-press.
  - Unmounting the chart, or passing different press states, deactivates a press that is still held.
  - `ref.actions.handleTouch` (now `selectAt`) and `actionsRef` drive the current chart after a re-render instead of the first render's data.

- On a `CartesianChart` with a `transformState` and pinch enabled, a second finger that lands before the press activates now fails the press, so the pinch wins at any speed. Before, a pinch whose fingers stayed still for longer than the press's long-press delay (100 ms by default) became a press on Android. Once a press is active, a second finger still joins it as a second press state or is ignored, so two press states on a pinch chart are pressed one finger after the other. While the chart's own pan or pinch is active, a finger that lands never starts a press, on `CartesianChart` and `PolarChart`. So a second finger that lands during a one-finger pan zooms. On Android such a finger could start a press after its long-press delay and cancel the pan and the pinch. A press on another chart that shares the `transformState` is not affected. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Stop the Reanimated 4.6+ dev warning "Dependencies should only be used on the web" at chart mount. Charts with a `chartPressState`, a `transformState` or animated paths passed dependency arrays to `useDerivedValue` and `useAnimatedReaction`. They now pass none, so Reanimated tracks each worklet's closure. Behaviour is unchanged on every supported Reanimated version. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A press, a tap or `selectAt` on a chart whose x axis runs right to left (for example `domain={{ x: [3, 1] }}`) now finds the datum under the finger. Before, it could pick a datum at the far end of the axis. Categories that a scale cannot place, such as zero on a log axis, no longer confuse the search either. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Rounded bars now animate smoothly from a value of 0. A rounded bar of zero height (or a square bar with fully rounded corners) used to have a different path shape, so an `animate` grow snapped half way instead of growing. You no longer need a tiny start value as a workaround. Bars that have a size draw the same pixels as before. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Size a secondary y axis's label column for the labels it draws. A `yAxis` entry after the first, without `tickValues`, draws the first axis's ticks mapped to its own scale, but the chart reserved its column from a different set of ticks, so its labels could overflow the column. The column now fits the drawn labels, and `tickCount: 0` on such an axis hides its labels and tick marks as it does on the first axis. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Print a secondary y axis's labels without float noise. A second y axis without `tickValues` places its labels on the first axis's lines, and its values could print as `5.6000000000000005` or `11.999999999999972`; they now print as `5.6` and `12`, and the axis column is sized for the shorter labels. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `CartesianChart` and `PolarChart` keep the same press, transform and hover gesture objects across renders while their inputs are equal. Inline `chartPressConfig`, `transformConfig` and `gestureHandlerConfig` objects are compared by value. The gestures and refs in `chartPressConfig.pan.simultaneousWithExternalGesture` are compared by identity, so switching to another ref links the new one. A parent re-render then no longer sends new gesture callbacks to the UI thread or the gesture config to native. A config object changed in place, rather than replaced, is not seen until another input changes. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Stack y axes that share a side. With two or more `yAxis` entries on the same side, the chart already reserved room for each, but drew every axis's labels and title next to the plot, so they overlapped and the outer space stayed empty. Now the first axis on a side sits next to the plot and each further one sits beyond it. Grid lines still span the plot. Horizontal charts' category axes stack the same way. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Stack `StackedArea` layers correctly when data has missing values. A layer after its own gap no longer picks up offsets from the start of the series, and a missing value in a lower layer now adds no height instead of pushing the layers above it to the top of the chart. Charts without missing values are unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedArea` and `useStackedAreaPaths` keep their paths when `areaOptions` is an inline function. A new function on each render rebuilt every layer's path and restarted the area animation; now only the options are read again, so new options still apply. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedArea` and `useStackedAreaPaths` now add the layers' values, not their canvas heights, for the points the chart builds. The top of each layer is at the sum of the values up to it, so stacks are right on a log, square-root or other nonlinear y scale. On a linear scale they draw as before when `y0` is the canvas y of the value 0. With a `y0` below that, for example `chartBounds.bottom` with bottom `domainPadding` or a y domain that does not start at 0, each layer above the first used to sit too high by that distance; it now sits on the layer below. A layer also draws on a log x axis that has a row at or below 0: that row is a gap instead of hiding the whole layer. When any point is one you build yourself in canvas coordinates, the whole stack still adds canvas heights. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedArea` compares inline `points` and `colors` arrays by value (the points arrays by identity), so inline literals no longer rebuild the area paths on every render. `useStackedAreaPaths` does the same for an inline `colors` array. A layer with more points than the JavaScript engine accepts as function arguments (about 100,000 or more) no longer throws "Maximum call stack size exceeded". ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedBar` and `HorizontalStackedBar` count their bars from the first layer that has points. A stack whose first layer was empty drew every bar 0 px wide. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- `StackedBar` and `HorizontalStackedBar` stack each row of `data` on its own. Two rows with the same label, drawn at two category positions, merged into one stack before, so their segments were drawn at the wrong heights and a tap could select a different segment from the one under it. When any layer holds points you build yourself, the layers still stack by label. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Report the correct `yIndex` when pressing vertical stacked bars. The touched value is now read through the chart's y scale, so `yIndex` is right when the plot has top padding, the y domain does not start at zero, segments are negative, or the y axis is logarithmic. Touches above or below every segment report `-1`, as horizontal stacked bars already did. `matchedIndex` and the press values and positions are unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- A press on a `StackedBar` on a second y axis names the segment under the finger, when the stack's keys come first in `yKeys`. The press read the stack on the first y axis and stacked keys from every axis, so on a chart with several `yAxis` entries it could name the wrong segment, or a key on another axis. It now reads the stack on the axis that places the first key in `yKeys`, in that axis's units, and stacks only the keys that axis places. `yIndex` is still the index in `yKeys`. Charts with one y axis, and horizontal charts, are unchanged. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

- Keep React off the per-frame path while panning and zooming a `CartesianChart`. Axes, tick labels, and grid lines now follow the gesture on the UI thread in the same frame as the chart content, so they no longer trail it (#538). The chart, its axes, and its gestures no longer re-render on every frame of a pan (#521, #505). A `labelRenderer` label's `canFitContent` is computed when the axes render, not every frame; while the view moves, the label hides once it leaves the range where it fits, as built-in labels do. A y label that did not fit (and that the renderer drew anyway) shows while its tick is inside the plot, so at rest the chart shows the same labels as without a transform. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  `useCartesianTransformContext` and `onScaleChange` now update at the same cadence as the ticks, not every frame; the details are under the major changes.

- Charts read each data value through one type check. Typed data is unchanged. Data that the types reject (for example an untyped API response) changes as follows: ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - A Cartesian y value that is not a number, `null` or `undefined` (for example the string `"5"`) is still a gap. `points[key][i].yValue` (and `y` on a vertical chart) is now `null`, not the original value. A bar label for it is now empty, and `formatLabel` gets `null`; before, it showed the string at a wrong position.
  - A Cartesian x value that is not a number, string or `Date` (for example `null`) is kept as `String(value)`. `points[key][i].xValue`, the press state's `x.value`, `formatXLabel`, a horizontal chart's `formatYLabel` and label renderers get that string. On a horizontal chart an `undefined` category is now labelled `"undefined"`, not with its index.
  - A polar chart compares its labels as numbers or strings when it checks whether the data changed. A `Date` label that is rebuilt on each render no longer resets the press state.

- Run chart pan and zoom through one viewport model on the UI thread. A pinch now zooms about the point under the fingers after any earlier pan or zoom, where it used to drift (#490). A pan during a pinch is applied instead of dropped, and the pinch scale is applied frame by frame, so pan and pinch compose in any order. On Android a two-finger pan now follows the centre of the fingers, as on iOS, instead of the first finger, so a pinch no longer slides the chart by that finger's travel. `PolarChart` runs pinch and pan simultaneously with the same composition instead of racing them. Writing `state.matrix` directly still works: the chart reads the new scale and translation back into its viewport. A Reanimated animation on it (such as `withTiming`) does not animate the view correctly: its frames, the last one too, drop the translation. Use `setViewport` or `resetViewport` with `animate`. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  Several charts can share one `transformState`: they share one viewport, a window in fractions of the plot area, and each chart shows it on its own plot area. Give every synced chart the same `transformConfig`. They use the pan bounds, zoom limits and `overscroll` of the chart that mounted first; when it unmounts, those of the next one apply, and a chart that mounts later joins after the charts already there. In development the chart warns once per `transformState` when two charts ask for different limits. Momentum, snap and the pan dimensions are those of the chart that got the last gesture, `setViewport` or `resetViewport` call. When that chart unmounts during a momentum glide, the glide goes on with the first chart's settings; a snap ease or a spring-back that is already running keeps its target. The limits are fractions of the plot area, so a bound holds at the same fraction on every chart. The shared `phase`, `panActive` and `zoomActive` describe the gestures on all of the charts (`phase` stays `"gesturing"` until the last one ends), a settle goes on when the chart that started it unmounts, and `window` is the same for every chart: fractions of each chart's own plot area. `state.matrix` is the matrix of the first chart that has a layout, so a chart with another plot area reads its own transform from `useCartesianTransformContext`.

- `transformState.phase` reads `"settling"` while writes to `transformState.matrix` go on (from your code or a Reanimated animation), then `"idle"` a frame after the last one; the axes, `onScaleChange` and `useCartesianTransformContext` catch up then. A change to `transformConfig.panBounds` or `transformConfig.zoomLimits` that moves a view at rest reaches `onScaleChange` and `useCartesianTransformContext` as well, so they are exact whenever the view is at rest. Charts that share one `transformState` settle once. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

  - A chart that unmounts during a pan or a pinch sets `phase`, `panActive` and `zoomActive` back, so a chart sharing its `transformState` is no longer left at `"gesturing"`.
  - A finger landing on the chart, or on any chart that shares its `transformState`, stops a settle where it is.

- Place x axis labels from the plot's edges. With a y `viewport` narrower than the data, inset x labels and labels on a top x axis were placed from the ends of the full y domain, outside the plot, so they did not show; they now sit at the plot edge with the tick marks, as without a viewport. An x axis `title` now sits past rotated outset labels (`labelRotate`) instead of running into them; the chart already reserved that room. ([#709](https://github.com/FormidableLabs/victory-native-xl/pull/709))

## 44.0.0

### Major Changes

- Charts no longer forward every React context of your app into the Skia canvas. `CartesianChart` and `PolarChart` used `its-fine` to do so, which subscribed each chart to every context above it: any change to any of them rendered the chart's canvas again, whether or not the chart read that context. ([#701](https://github.com/FormidableLabs/victory-native-xl/pull/701))

  The chart's own contexts (`useCartesianChartContext`, `useCartesianTransformContext`, the polar and pie contexts) work as before. To read one of your own contexts in a component rendered inside a chart, list it in the new `contexts` prop:

  ```tsx
  <CartesianChart contexts={[ThemeContext]} {...props}>
    {({ points }) => <ThemedLine points={points.y} />}
  </CartesianChart>
  ```

  Without it, `useContext(ThemeContext)` inside the chart now returns the default value of the context. Headless charts are not affected. The `its-fine` dependency, and the global `console.error` wrapper it installed, are gone.

### Patch Changes

- Remove the `d3-zoom` and `react-fast-compare` dependencies. Only one class of `d3-zoom` was used, to rescale the axes of a panned or zoomed chart, yet it brought in `d3-selection`, `d3-transition`, `d3-drag` and the rest of d3's DOM stack, none of which can run in React Native: a few lines now do the same rescaling. The three comparisons done with `react-fast-compare` use a small helper. `d3-scale` is now the only runtime dependency of the library. ([#707](https://github.com/FormidableLabs/victory-native-xl/pull/707))

- Charts that do not use pan and zoom no longer pay for it. `CartesianChart` only sets up the animated reaction that tracks the transform when a `transformState` is passed, which removes a second render of the whole chart on every mount, and charts without any gesture (`chartPressState`, `transformState` or `customGestures`) no longer mount a gesture detector over the canvas. `useChartTransformState` now returns the same `state`, with the same `panActive` and `zoomActive` shared values, on every render instead of creating new ones each time. ([#706](https://github.com/FormidableLabs/victory-native-xl/pull/706))

## 43.2.0

### Minor Changes

- Add `buildLinePath` and `buildAreaPath`, the functions that `useLinePath` and `useAreaPath` build their paths with. They are worklets, so a path can now also be built on the UI thread, for instance in `useDerivedValue`, without going through the JS thread. ([#703](https://github.com/FormidableLabs/victory-native-xl/pull/703))

  The line and area generators and the curves that came from `d3-shape` are now part of the library, written as worklets that draw straight into a Skia `PathBuilder`. Every `curveType` draws exactly what it drew before, and `d3-shape` is no longer a dependency.

### Patch Changes

- Animated paths no longer serialize and parse SVG on every frame. When the path being animated to cannot be interpolated directly with the previous one, `useAnimatedPath` (and the `animate` prop built on it) printed both paths as SVG, rounded them and parsed them back on every frame of the animation; this is now done once, when the path changes. An animation also only (re)starts when the path changes: rendering again with the same path, for instance with an inline `animate` config, used to restart it and jump to its end. Paths are no longer copied on every render. ([#702](https://github.com/FormidableLabs/victory-native-xl/pull/702))

## 43.1.1

### Patch Changes

- Build line and area paths directly in a Skia `PathBuilder` instead of printing an SVG path string and parsing it back. `Line`, `Area`, `AreaRange`, `StackedArea` and their hooks build their paths several times faster and render exactly the same pixels, for every curve type. Linear lines use a single `addPoly` call on native. `Pie.SliceAngularInset` no longer serializes its path on every render or allocates a paint it does not use. ([#699](https://github.com/FormidableLabs/victory-native-xl/pull/699))

## 43.1.0

### Minor Changes

- Raise the `react-native-skia` peer dependency floor from 2.15.1 to 2.15.5 (the latest 2.x release). 2.15.3–2.15.5 bring React Native Web improvements (one shared WebGL context for all canvases, and fixes for canvases in `<Activity>` and StrictMode) and an Android fix for canvases inside a `Modal`. If your app pins `react-native-skia` below 2.15.5, upgrade it with `yarn add react-native-skia@^2.15.5`. Skia 3 is still not supported. ([#697](https://github.com/FormidableLabs/victory-native-xl/pull/697))

## 43.0.1

### Patch Changes

- Support React Native Gesture Handler 3 alongside 2 using its retained Gesture builder API. Derive gesture types from the builders so custom gestures, press configuration, and pan/zoom declarations remain compatible with both versions. ([#692](https://github.com/FormidableLabs/victory-native-xl/pull/692))

## 43.0.0

### Major Changes

- Migrate from `@shopify/react-native-skia` to `react-native-skia` 2.15.1 or later in the 2.x series. Remove the scoped package, update Skia imports and test mocks, and rebuild native apps. Chart APIs remain unchanged; Skia 3 is not supported. ([#690](https://github.com/FormidableLabs/victory-native-xl/pull/690))

  Align peer requirements with Skia 2.15 and its Worklets integration: React 19+, React Native 0.79+, Reanimated 4.x (4.1.7+), and Worklets 0.7+. Reanimated 4 requires the New Architecture; use compatible Reanimated/Worklets versions for your React Native version. Restrict Gesture Handler to the supported 2.x series. Bare React Native apps must replace `react-native-reanimated/plugin` with `react-native-worklets/plugin`; Expo's Babel preset configures it automatically.

## 42.0.1

### Patch Changes

- Fix Pie.SliceAngularInset hiding sibling slices on web while preserving the existing useSliceAngularInsetPath API. ([#685](https://github.com/FormidableLabs/victory-native-xl/pull/685))

## 42.0.0

### Major Changes

- Raise minimum `@shopify/react-native-skia` to `>=2.6.0` and migrate chart path construction to the immutable `PathBuilder` API. Raise minimum `react-native-reanimated` to `>=3.19.1` to align with Skia 2.6. ([#680](https://github.com/FormidableLabs/victory-native-xl/pull/680))

## 41.26.0

### Minor Changes

- Add Cartesian candlestick chart rendering with `Candlestick`, `useCandlestickPaths`, and OHLC geometry utilities. ([#676](https://github.com/FormidableLabs/victory-native-xl/pull/676))

  Includes examples for scrub interaction, windowed OHLC updates, custom candle styling, and doji or missing-value cases.

## 41.25.0

### Minor Changes

- Add optional Cartesian axis titles with automatic chart-space reservation. ([#672](https://github.com/FormidableLabs/victory-native-xl/pull/672))

- Add data label formatting and rotation options for Cartesian bars. ([#672](https://github.com/FormidableLabs/victory-native-xl/pull/672))

- Add measurement-aware custom Cartesian axis label renderers. ([#672](https://github.com/FormidableLabs/victory-native-xl/pull/672))

- Add an opt-in Skia Paragraph axis label renderer helper for multilingual labels. ([#672](https://github.com/FormidableLabs/victory-native-xl/pull/672))

## 41.24.0

### Minor Changes

- Add `HorizontalStackedBar` and `useHorizontalStackedBarPaths` for stacked bar charts inside `CartesianChart orientation="horizontal"`. ([#670](https://github.com/FormidableLabs/victory-native-xl/pull/670))

### Patch Changes

- Add orientation-neutral `isStart`, `isEnd`, `seriesIndex`, and `datumIndex` fields to stacked bar `barOptions` while preserving existing vertical field aliases. ([#670](https://github.com/FormidableLabs/victory-native-xl/pull/670))

## 41.23.0

### Minor Changes

- Add horizontal Cartesian bar chart support through `CartesianChart orientation="horizontal"` and the new `HorizontalBar` and `HorizontalBarGroup` components. ([#668](https://github.com/FormidableLabs/victory-native-xl/pull/668))

  Horizontal chart axis formatter types now match the runtime axis roles: `xAxis.formatXLabel` receives numeric value ticks, while `yAxis.formatYLabel` receives `xKey` category values.

## 41.22.0

### Minor Changes

- Assign Cartesian chart mutable `actionsRef` through React's imperative handle, and allow Reanimated shared-value action refs for worklet custom gestures. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Export bar overlay helpers including `useBarWidth`, `getBarWidth`, `useCartesianChartContext`, and `createRoundedRectPath`. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Export and provide `useCartesianTransformContext` so chart children can read the current transform scale and translation. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Add `chartPressConfig.pan.simultaneousWithExternalGesture` for running chart press gestures simultaneously with external gesture refs such as parent scroll views. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Support newline-delimited multiline labels for Cartesian x and y axes. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Add transform pan activation and failure offset options so chart panning can coordinate with parent scroll gestures. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

### Patch Changes

- Keep Cartesian y scales finite when every value for a y key is missing. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Cap rounded Cartesian bar corner radii to half of the rendered bar width. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Bridge Cartesian chart context into the Skia canvas to avoid multiple-renderer context provider warnings. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Apply explicit zero values in `chartPressConfig.pan` and wire Y-axis pan offsets to the matching gesture methods. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Limit downsampled explicit axis `tickValues` to the requested `tickCount`. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Avoid reserving Cartesian x-axis label space when x-label formatting intentionally returns empty labels. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Avoid reserving Cartesian y-axis label offset space when y-label formatting intentionally returns empty labels. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Preserve explicit empty y-axis labels during Cartesian layout measurement so hidden labels do not reserve y-axis space. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Respect explicit `barWidth={0}` on Cartesian bar groups. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Respect explicit `barWidth={0}` on Cartesian bar components. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Preserve the full scale domain when `domainPadding` is used with a viewport. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Keep first and last x-axis labels visible by clamping label drawing inside the chart bounds. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Keep the chart gesture overlay aligned with the visible chart area during pan and zoom transforms. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Return JSX elements from grouped bar, stacked bar, and pie chart components so their declaration types can be used as JSX components. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Preserve legacy `axisOptions` frame line color and width when normalizing Cartesian axes. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Keep log y scales finite when missing or non-positive values cannot define a valid positive domain, and treat non-positive log values as missing points. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Measure Cartesian ordinal x-axis labels using formatted x values instead of tick indexes. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Avoid reserving Cartesian x-axis label space when x ticks are disabled. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Use ordinal x-data indexes when normalizing Cartesian x-axis ticks so categorical axes respect `tickCount` and avoid extra scale-generated ticks. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Reset Cartesian chart press state when chart data changes so tooltips do not remain active on stale data. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Keep rotated x-axis label layout finite when no x ticks are rendered. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Keep single-value log y scales positive and finite. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Prevent `CartesianChart` from replaying a `chartPressState` touch that was released before long-press pan activation. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Preserve explicit zero scale values when reading transform matrix components while keeping axis rescaling finite. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Use the x-axis `labelOffset` when reserving Cartesian x-label layout space instead of reading the current y-axis offset. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

- Respect `tickCount={0}` when explicit axis `tickValues` are provided so no ticks or tick labels are rendered. ([#664](https://github.com/FormidableLabs/victory-native-xl/pull/664))

## 41.21.1

### Patch Changes

- Fix `chartPressConfig.pan` Y offset options being applied to X gesture methods. ([#655](https://github.com/FormidableLabs/victory-native-xl/pull/655))

## 41.21.0

### Minor Changes

- Add explicitSize and headless rendering support to CartesianChart and PolarChart ([#657](https://github.com/FormidableLabs/victory-native-xl/pull/657))

## 41.20.3

### Patch Changes

- Fix Cartesian chart press coordinate mapping for nested layouts and transformed charts. ([#654](https://github.com/FormidableLabs/victory-native-xl/pull/654))

- adjust peer deps ([#628](https://github.com/FormidableLabs/victory-native-xl/pull/628))

## 41.20.2

### Patch Changes

- all scrolling and scrubbing ([#633](https://github.com/FormidableLabs/victory-native-xl/pull/633))

## 41.20.1

### Patch Changes

- use `View` for cartestian chart `onLayout` ([#621](https://github.com/FormidableLabs/victory-native-xl/pull/621))

## 41.20.0

### Minor Changes

- Add `stepAfter` and `stepBefore` to the line curve options ([#618](https://github.com/FormidableLabs/victory-native-xl/pull/618))

## 41.19.3

### Patch Changes

- Add ref Prop to CartesianChart to Expose Skia Canvas and Chart Actions ([#599](https://github.com/FormidableLabs/victory-native-xl/pull/599))

## 41.19.2

### Patch Changes

- fixes type exports ([#609](https://github.com/FormidableLabs/victory-native-xl/pull/609))

## 41.19.1

### Patch Changes

- move deprecate canvas onLayout onto parent containers ([#605](https://github.com/FormidableLabs/victory-native-xl/pull/605))

## 41.19.0

### Minor Changes

- fix: update package.json exports format for Metro compatibility ([#581](https://github.com/FormidableLabs/victory-native-xl/pull/581))

## 41.18.0

### Minor Changes

- Add scale logarithmic to cartesian charts ([#592](https://github.com/FormidableLabs/victory-native-xl/pull/592))

## 41.17.4

### Patch Changes

- remove temporary polar chart hack by bumping skia dep ([#575](https://github.com/FormidableLabs/victory-native-xl/pull/575))

## 41.17.3

### Patch Changes

- Bump example app dependencies + fix two issues with updated versions ([#567](https://github.com/FormidableLabs/victory-native-xl/pull/567))

## 41.17.2

### Patch Changes

- Add curve type `basis` for lines ([#565](https://github.com/FormidableLabs/victory-native-xl/pull/565))

## 41.17.1

### Patch Changes

- fix rotate label transformation ([#504](https://github.com/FormidableLabs/victory-native-xl/pull/504))

## 41.17.0

### Minor Changes

- Add gestureHandlerConfig prop to CartesianChart for customizable gesture handling. ([#517](https://github.com/FormidableLabs/victory-native-xl/pull/517))

## 41.16.2

### Patch Changes

- Add `upperPoints` and `lowerPoints` properties as an alternative to `points` for `AreaRange` component ([#488](https://github.com/FormidableLabs/victory-native-xl/pull/488))

- fix hard crash when data is empty ([#509](https://github.com/FormidableLabs/victory-native-xl/pull/509))

- Make it possible to zoom/pan simultaneously ([#489](https://github.com/FormidableLabs/victory-native-xl/pull/489))

## 41.16.1

### Patch Changes

- Fix bar group positioning ([#478](https://github.com/FormidableLabs/victory-native-xl/pull/478))

## 41.16.0

### Minor Changes

- add custom x-axis label rotate ([#469](https://github.com/FormidableLabs/victory-native-xl/pull/469))

## 41.15.0

### Minor Changes

- Add AreaRange component ([#466](https://github.com/FormidableLabs/victory-native-xl/pull/466))

## 41.14.0

### Minor Changes

- Add animations for pie chart ([#451](https://github.com/FormidableLabs/victory-native-xl/pull/451))

## 41.13.0

### Minor Changes

- Add ability to scroll chart data ([#437](https://github.com/FormidableLabs/victory-native-xl/pull/437))

## 41.12.5

### Patch Changes

- Fix calculating y scale range based on label position configurations. ([#445](https://github.com/FormidableLabs/victory-native-xl/pull/445))

## 41.12.4

### Patch Changes

- add package 'its-fine' for polar chart shared contexts ([#440](https://github.com/FormidableLabs/victory-native-xl/pull/440))

## 41.12.3

### Patch Changes

- allow tickValues for multiple Y axes ([#438](https://github.com/FormidableLabs/victory-native-xl/pull/438))

## 41.12.2

### Patch Changes

- Fixes Reanimated warning ([#435](https://github.com/FormidableLabs/victory-native-xl/pull/435))

## 41.12.1

### Patch Changes

- Fix warnings associated with newer versions of Reanimated ([#423](https://github.com/FormidableLabs/victory-native-xl/pull/423))

## 41.12.0

### Minor Changes

- Add additional configuration options for pan gesture. ([#418](https://github.com/FormidableLabs/victory-native-xl/pull/418))

- Add ability to pass use custom gesture definitions. ([#417](https://github.com/FormidableLabs/victory-native-xl/pull/417))

## 41.11.0

### Minor Changes

- Add support for Pan/Zoom ([#425](https://github.com/FormidableLabs/victory-native-xl/pull/425))

## 41.10.0

### Minor Changes

- Add stacked area charts ([#387](https://github.com/FormidableLabs/victory-native-xl/pull/387))

## 41.9.0

### Minor Changes

- Expose chart xTick and yTick values ([#409](https://github.com/FormidableLabs/victory-native-xl/pull/409))

## 41.8.0

### Minor Changes

- Add `matchedIndex` to chart press state ([#405](https://github.com/FormidableLabs/victory-native-xl/pull/405))

## 41.7.0

### Minor Changes

- Updates the lineWidth prop for frame to allow for configuring the width per side. ([#397](https://github.com/FormidableLabs/victory-native-xl/pull/397))

### Patch Changes

- Fix determining stacked bar count from points structure ([#404](https://github.com/FormidableLabs/victory-native-xl/pull/404))

## 41.6.2

### Patch Changes

- Add pie size prop ([#392](https://github.com/FormidableLabs/victory-native-xl/pull/392))

## 41.6.1

### Patch Changes

- Fix stacked bar rounded corners for non-uniform datasets and add support for positive and negative values in the same column. ([#386](https://github.com/FormidableLabs/victory-native-xl/pull/386))

## 41.6.0

### Minor Changes

- Add dashed path effect option for X and Y axes ([#372](https://github.com/FormidableLabs/victory-native-xl/pull/372))

## 41.5.0

### Minor Changes

- Added domain property for multiple y axes ([#375](https://github.com/FormidableLabs/victory-native-xl/pull/375))

### Patch Changes

- Fix frame prop ([#379](https://github.com/FormidableLabs/victory-native-xl/pull/379))

## 41.4.0

### Minor Changes

- Add multiple y-axis support ([#352](https://github.com/FormidableLabs/victory-native-xl/pull/352))

## 41.3.0

### Minor Changes

- Added pie chart labels ([#362](https://github.com/FormidableLabs/victory-native-xl/pull/362))

## 41.2.0

### Minor Changes

- Added labels to bar charts. ([#353](https://github.com/FormidableLabs/victory-native-xl/pull/353))

## 41.1.2

### Patch Changes

- Add Stacked Bars support ([#315](https://github.com/FormidableLabs/victory-native-xl/pull/315))

## 41.1.1

### Patch Changes

- Add curve type `monotoneX` for lines ([#325](https://github.com/FormidableLabs/victory-native-xl/pull/325))

## 41.1.0

### Minor Changes

- Added support for web as a platform ([#330](https://github.com/FormidableLabs/victory-native-xl/pull/330))

## 41.0.2

### Patch Changes

- fix domain padding bottom on bar charts ([#303](https://github.com/FormidableLabs/victory-native-xl/pull/303))

- Add circleSweepDegrees and startAngle props to PieChart ([#307](https://github.com/FormidableLabs/victory-native-xl/pull/307))

## 41.0.1

### Patch Changes

- Fix yLabel width calculation to better align x-scale ([#291](https://github.com/FormidableLabs/victory-native-xl/pull/291))

- Replace getTextWidth with measureText ([#290](https://github.com/FormidableLabs/victory-native-xl/pull/290))

- fix: `useAnimatedPath` no longer jumps when path changes during animation ([#287](https://github.com/FormidableLabs/victory-native-xl/pull/287))

- fix negative bar charts for bar groups ([#295](https://github.com/FormidableLabs/victory-native-xl/pull/295))

## 41.0.0

### Major Changes

- Bump Expo 51, RN 74, Skia 1.0+ ([#259](https://github.com/FormidableLabs/victory-native-xl/pull/259))

### Minor Changes

- Add negative bar value support ([#262](https://github.com/FormidableLabs/victory-native-xl/pull/262))

## 40.2.1

### Patch Changes

- remove defaultProps ([#273](https://github.com/FormidableLabs/victory-native-xl/pull/273))

- Fix pie chart rendering when multiple elements have 0 values ([#266](https://github.com/FormidableLabs/victory-native-xl/pull/266))

## 40.2.0

### Minor Changes

- add tickValues to axisOptions prop ([#255](https://github.com/FormidableLabs/victory-native-xl/pull/255))

- Add `barWidth` and `barCount` prop for `Bar` and `BarGroup` ([#238](https://github.com/FormidableLabs/victory-native-xl/pull/238))

### Patch Changes

- export `PieSliceData` type ([#249](https://github.com/FormidableLabs/victory-native-xl/pull/249))

## 40.1.1

### Patch Changes

- fix: add onEnd callback for cartesian pangesture ([#230](https://github.com/FormidableLabs/victory-native-xl/pull/230))

- resolve single data point dupe keys warning ([#237](https://github.com/FormidableLabs/victory-native-xl/pull/237))

## 40.1.0

### Minor Changes

- Extend axisOptions lineWidth & lineColor API to allow for custom axis configuration ([#209](https://github.com/FormidableLabs/victory-native-xl/pull/209))

- Add Pie/Donut charts ([#191](https://github.com/FormidableLabs/victory-native-xl/pull/191))

## 40.0.4

### Patch Changes

- Fixes interaction between gestures and scrolling for charts on Android. Added prop `gestureLongPressDelay` to `CartesianChart` . ([#186](https://github.com/FormidableLabs/victory-native-xl/pull/186))

## 40.0.3

### Patch Changes

- Fixed grid and frame lineWidth prop. ([#174](https://github.com/FormidableLabs/victory-native-xl/pull/174))

## 40.0.2

### Patch Changes

- Fix asNumber per #135 so that null values don't get coerced to 0 ([#138](https://github.com/FormidableLabs/victory-native-xl/pull/138))

## 40.0.1

### Patch Changes

- Remove pre-production disclaimer from README ([#134](https://github.com/FormidableLabs/victory-native-xl/pull/134))

## 40.0.0

### Major Changes

- First next release. ([#82](https://github.com/FormidableLabs/victory-native-xl/pull/82))

### Patch Changes

- Add 'roundedCorners' prop to 'BarGroup' component ([#115](https://github.com/FormidableLabs/victory-native-xl/pull/115))

- Adds onChartBoundsChange prop to CartesianChart ([#117](https://github.com/FormidableLabs/victory-native-xl/pull/117))

- Support "missing data", add `connectMissingData` prop to line/area charts. Allows for null/undefined y-values. ([#129](https://github.com/FormidableLabs/victory-native-xl/pull/129))

- Include src files in distribution tarball ([#100](https://github.com/FormidableLabs/victory-native-xl/pull/100))

- Loosen peer dependency requirements ([#111](https://github.com/FormidableLabs/victory-native-xl/pull/111))

- Add package provenance ([#108](https://github.com/FormidableLabs/victory-native-xl/pull/108))

- Updates to signature of useChartPressState, internal changes, to support non-numerical input values. ([#105](https://github.com/FormidableLabs/victory-native-xl/pull/105))

- Fixed initial x value for useChartStatePress() ([#121](https://github.com/FormidableLabs/victory-native-xl/pull/121))

## 40.0.0-next.7

### Patch Changes

- Support "missing data", add `connectMissingData` prop to line/area charts. Allows for null/undefined y-values. ([#129](https://github.com/FormidableLabs/victory-native-xl/pull/129))

## 40.0.0-next.6

### Patch Changes

- Fixed initial x value for useChartStatePress() ([#121](https://github.com/FormidableLabs/victory-native-xl/pull/121))

## 40.0.0-next.5

### Patch Changes

- Adds onChartBoundsChange prop to CartesianChart ([#117](https://github.com/FormidableLabs/victory-native-xl/pull/117))

## 40.0.0-next.4

### Patch Changes

- Add 'roundedCorners' prop to 'BarGroup' component ([#115](https://github.com/FormidableLabs/victory-native-xl/pull/115))

- Loosen peer dependency requirements ([#111](https://github.com/FormidableLabs/victory-native-xl/pull/111))

## 40.0.0-next.3

### Patch Changes

- Add package provenance ([#108](https://github.com/FormidableLabs/victory-native-xl/pull/108))

## 40.0.0-next.2

### Patch Changes

- Updates to signature of useChartPressState, internal changes, to support non-numerical input values. ([#105](https://github.com/FormidableLabs/victory-native-xl/pull/105))

## 40.0.0-next.1

### Patch Changes

- Include src files in distribution tarball ([#100](https://github.com/FormidableLabs/victory-native-xl/pull/100))

## 40.0.0-next.0

### Major Changes

- First next release. ([#82](https://github.com/FormidableLabs/victory-native-xl/pull/82))

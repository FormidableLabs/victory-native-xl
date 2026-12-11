import candlestickBasic from "@site/examples/candlestick/CandlestickBasic.tsx?live";
import candlestickRatio from "@site/examples/candlestick/CandlestickRatio.tsx?live";
import candlestickOptions from "@site/examples/candlestick/CandlestickOptions.tsx?live";

# `Candlestick` (Component)

The `Candlestick` component draws open, high, low, and close values inside a
`CartesianChart`. It is commonly used for financial time-series charts where
each x value represents a time period.

## Example

<LiveExample example={candlestickBasic} gallery="finance/trading-chart" />

The example sets `categoryLayout="band"` on the chart, so the first and last candles are whole; see [band layout](../cartesian-chart.md#band-layout).

## Taps

A `Candlestick` is a tap target for `tap.target` `"lane"` and `"mark"` ([hit modes](../chart-gestures.mdx#hit-modes)): with `"lane"`, a tap anywhere within a candle's width selects it; with `"mark"`, only a tap inside the box around the candle's body and wick does (body width by full wick height). Candles you draw yourself from `useCandlestickPaths` are not tap targets.

## Props

### `openPoints`, `highPoints`, `lowPoints`, `closePoints`

`PointsArray` values from the `CartesianChart` render function. The parent chart
must include all four fields in `yKeys` so the y-domain accounts for the full
OHLC range.

### `chartBounds`

The `chartBounds` render argument from `CartesianChart`. This is used to compute
automatic candle width.

### `candleColors`

An object for status-based colors:

```ts
{
  positive?: Color;
  negative?: Color;
  neutral?: Color;
}
```

`positive` candles close above open, `negative` candles close below open, and
`neutral` candles have equal open and close values. The defaults are `#26a69a`
(positive), `#ef5350` (negative) and `#737375` (neutral); a color you leave out
keeps its default. The body and the wick of a candle take the same color.

### `candleRatio`

A number from `0` to `1` that controls how much of the available x spacing each
candle body uses. Defaults to `0.6`. Values outside `0` to `1` are clamped.

<LiveExample example={candlestickRatio} hint="Pick a candle ratio." />

### `candleWidth`

An explicit candle body width in canvas pixels. This takes precedence over
`candleRatio`.

### `candleCount`

An optional count used to compute candle width as if there were `candleCount`
x values. This is useful when rendering a moving window of a larger data set.

The body width comes from `candleWidth` first, then `candleCount`, then the
band when the chart has `categoryLayout="band"` (`candleRatio` of the band
step, so the candles at the plot edges are whole; see
[band layout](../cartesian-chart.md#band-layout)), then the point layout.

### `minBodyHeight`

The minimum body height in canvas pixels. Defaults to `1`, which keeps doji
candles visible.

### `wickStrokeWidth`

The stroke width for high-low wicks. Defaults to `1`.

### `candleOptions`

A callback for per-candle styling, of type
[`CandlestickOptionsFn`](#candlestickoptionsfn):

```tsx
<Candlestick
  openPoints={points.open}
  highPoints={points.high}
  lowPoints={points.low}
  closePoints={points.close}
  chartBounds={chartBounds}
  candleOptions={({ datumIndex, isPositive, high, low }) => ({
    body: {
      opacity: isPositive ? 1 : 0.75,
    },
    wick: {
      strokeWidth: high - low > 10 ? 2 : 1,
    },
  })}
/>
```

The callback receives a `CandlestickOptionsContext`: the candle's geometry (see
[`useCandlestickPaths`](./use-candlestick-paths.md#geometry)) with
`isPositive`, `isNegative` and `isNeutral`. It returns a `CandlestickOptions`
object with `body` options (`color`,
`blendMode`, `opacity`, `antiAlias`, `children`) and `wick` options (the same,
plus `strokeWidth` and `strokeCap`). A `color` replaces the `candleColors`
color, and a wick `strokeWidth` replaces `wickStrokeWidth`.

`datumIndex` is the candle's index in `data`, also when the chart sorts by x (for points you build, its index in the points arrays). Use it to read other fields of the datum, as this example does to fade the candles of quiet days:

<LiveExample example={candlestickOptions} gallery="finance/chart-styles" />

The default render path batches candles by status for performance. Supplying
`candleOptions` opts into per-candle paths so each candle can be styled
individually.

#### `CandlestickOptionsFn`

The type of the `candleOptions` callback:

```ts
type CandlestickOptionsFn = (
  context: CandlestickOptionsContext,
) => CandlestickOptions;
```

Use it to write the callback outside JSX, for example to reuse it or to pick
it with state. This callback draws hollow rising candles: the body fills with
the background color (white here), and a Skia `Paint` child adds an outline in
the rising color. Other candles keep their `candleColors`.

```tsx
import { Paint } from "react-native-skia";
import { Candlestick, type CandlestickOptionsFn } from "victory-native";

const hollow: CandlestickOptionsFn = ({ isPositive }) =>
  isPositive
    ? {
        body: {
          color: "white",
          children: <Paint style="stroke" strokeWidth={1.25} color="#26a69a" />,
        },
      }
    : {};

<Candlestick
  openPoints={points.open}
  highPoints={points.high}
  lowPoints={points.low}
  closePoints={points.close}
  chartBounds={chartBounds}
  candleOptions={hollow}
/>;
```

### `animate`

The `animate` prop takes an
[animation config object](../../animated-paths.md#animconfig) and animates the
generated Skia paths when they change.

### Paint properties

The component also passes these paint props to the underlying Skia paths:

- `blendMode`
- `opacity`
- `antiAlias`

## Interaction

`Candlestick` uses the existing `CartesianChart` press model. A touch selects
the nearest x value, and the press state exposes the matching OHLC values:

```ts
state.matchedIndex.value;
state.x.value.value;
state.x.position.value;
state.y.open.value.value;
state.y.high.value.value;
state.y.low.value.value;
state.y.close.value.value;
```

This is designed for mobile scrub interaction. It does not require the touch to
land exactly on the candle body or wick.

## Current Scope

Use numbers, string categories or `Date`s for `xKey`. To place `Date` or
epoch-ms values by time, set `xAxis.scale` to `"utc"` or `"time"`; see
[Time scales](../cartesian-chart.md#time-scales).

**Gallery examples:** [Trading chart](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/trading-chart.tsx), [Chart styles](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/chart-styles.tsx). See the [Gallery](../../gallery.md) for more.

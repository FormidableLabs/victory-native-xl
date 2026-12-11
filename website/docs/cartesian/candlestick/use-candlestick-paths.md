import candlestickPathsOhlc from "@site/examples/candlestick/CandlestickPathsOhlc.tsx?live";

# `useCandlestickPaths`

`useCandlestickPaths` builds Skia paths for candlestick bodies and wicks from
four `PointsArray` values. The `Candlestick` component uses this hook
internally, but the hook is exported for custom mark composition.

## Example

The hook gives you each candle's geometry and the candle width, so you can draw
marks that `Candlestick` does not. Here they become OHLC bars: a high-low line
with the open as a tick to the left and the close as a tick to the right, built
into one Skia path per direction.

<LiveExample example={candlestickPathsOhlc} />

## Arguments

```ts
useCandlestickPaths({
  openPoints: PointsArray;
  highPoints: PointsArray;
  lowPoints: PointsArray;
  closePoints: PointsArray;
  chartBounds: ChartBounds;
  candleWidth?: number;
  candleRatio?: number;
  candleCount?: number;
  minBodyHeight?: number;
  candleColors?: {
    positive?: Color;
    negative?: Color;
    neutral?: Color;
  };
  wickStrokeWidth?: number;
  candleOptions?: CandlestickOptionsFn;
});
```

### `openPoints`, `highPoints`, `lowPoints`, `closePoints`

The transformed OHLC points from the `CartesianChart` render function.

### `chartBounds`

The chart bounds from the `CartesianChart` render function. This is used to
compute automatic candle width.

### `candleWidth`, `candleRatio`, `candleCount`

Width controls. `candleWidth` wins when supplied. Otherwise the hook uses the
same width contract as bar marks, with `candleRatio` (default `0.6`, clamped to
`0` to `1`) controlling how much of the available x spacing is used and
`candleCount` optionally stabilizing widths for dynamic windows. In
[band layout](../cartesian-chart.md#band-layout), a candle without
`candleWidth` or `candleCount` is `candleRatio` of the band.

### `minBodyHeight`

Minimum candle body height in canvas pixels. Defaults to `1`. This keeps neutral
and very small body candles visible.

### `candleColors`

Status colors for positive, negative, and neutral candles. The defaults are
`#26a69a`, `#ef5350` and `#737375`.

### `wickStrokeWidth`

Default stroke width for wick paths. Defaults to `1`.

### `candleOptions`

When omitted, the hook returns batched grouped paths by status. When supplied,
the hook returns one body path and one wick path per candle with the callback's
style options applied. The callback is a
[`CandlestickOptionsFn`](./candlestick.md#candlestickoptionsfn), the same as
the `Candlestick` prop.

## Returns

The hook returns a discriminated union.

### Grouped mode

```ts
{
  mode: "grouped";
  candleWidth: number;
  geometry: CandlestickGeometry[];
  groups: CandlestickPathGroup[];
}
```

Grouped mode is the default. It batches all positive, negative, and neutral
candles into status-based body and wick paths. Draw the wick path as a stroke
and the body path as a fill:

```tsx
paths.groups.map((group) => (
  <React.Fragment key={group.key}>
    <Path path={group.wickPath} style="stroke" {...group.wickOptions} />
    <Path path={group.bodyPath} style="fill" {...group.bodyOptions} />
  </React.Fragment>
));
```

### Custom mode

```ts
{
  mode: "custom";
  candleWidth: number;
  geometry: CandlestickGeometry[];
  candles: CustomCandlestickPath[];
}
```

Custom mode is enabled by `candleOptions` and returns per-candle body and wick
paths.

## Geometry

Each `CandlestickGeometry` entry contains the raw OHLC values, transformed y
positions, body rectangle, wick line, status, x position, raw x value, and datum
index (`datumIndex`: the candle's index in `data`, also when the chart sorts by
x; for points you build, its index in the points arrays). This is useful for overlays, labels, custom hit testing, and fully custom
rendering.

## `getCandlestickGeometry`

`getCandlestickGeometry` is the pure function that `useCandlestickPaths` uses
to compute the [geometry](#geometry). It builds no Skia paths and is not a
hook, so you can call it anywhere, including conditionally inside the
`CartesianChart` render function. Use it when you draw the candles yourself,
for example as OHLC bars or your own Skia paths, and choose the candle width.

```ts
getCandlestickGeometry({
  openPoints: PointsArray;
  highPoints: PointsArray;
  lowPoints: PointsArray;
  closePoints: PointsArray;
  candleWidth: number;
  minBodyHeight?: number;
}): CandlestickGeometry[];
```

The argument type is `GetCandlestickGeometryArgs`:

- `openPoints`, `highPoints`, `lowPoints`, `closePoints`: the OHLC points from
  the `CartesianChart` render function.
- `candleWidth`: the body width in canvas pixels. It is required: the function
  does not compute a width from the chart bounds or the band. A negative width
  counts as `0`.
- `minBodyHeight`: the minimum body height in canvas pixels. Defaults to `1`.

It returns one `CandlestickGeometry` per candle, in point order. It skips a
candle when its x value or one of its four y values is missing or not a finite
number, so use `datumIndex`, not the array index, to find the candle's datum.
`body` is a `CandlestickRect` (`x`, `y`, `width`, `height`), `wick` is a
`CandlestickLine` (`x`, `y1`, `y2`), and `status` is a `CandlestickStatus`
(`"positive"`, `"negative"` or `"neutral"`).

This render function draws OHLC bars, with the open and close ticks as wide as
the body:

```tsx
import { Path, Skia } from "react-native-skia";
import { CartesianChart, getCandlestickGeometry } from "victory-native";

<CartesianChart
  data={DATA}
  xKey="day"
  yKeys={["open", "high", "low", "close"]}
  categoryLayout="band"
>
  {({ points, chartBounds }) => {
    const candles = getCandlestickGeometry({
      openPoints: points.open,
      highPoints: points.high,
      lowPoints: points.low,
      closePoints: points.close,
      candleWidth: (0.6 * (chartBounds.right - chartBounds.left)) / DATA.length,
    });
    const bars = Skia.PathBuilder.Make();
    for (const { x, wick, body, openY, closeY } of candles) {
      bars.moveTo(x, wick.y1).lineTo(x, wick.y2);
      bars.moveTo(body.x, openY).lineTo(x, openY);
      bars.moveTo(x, closeY).lineTo(body.x + body.width, closeY);
    }
    return (
      <Path
        path={bars.build()}
        style="stroke"
        strokeWidth={2}
        color="#737375"
      />
    );
  }}
</CartesianChart>;
```

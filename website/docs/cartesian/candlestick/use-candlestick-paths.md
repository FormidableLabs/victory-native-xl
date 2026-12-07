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
  candleOptions?: (context: CandlestickOptionsContext) => CandlestickOptions;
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
style options applied.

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

import histogramBasic from "@site/examples/guides/HistogramBasic.tsx?live";
import histogramUnevenBins from "@site/examples/guides/HistogramUnevenBins.tsx?live";

# Histogram

This guide bins raw numbers with `binData` and draws them as a histogram: bars that touch, one per bin, with the bin's count as its height. Here are 80 API response times in 50 ms bins:

<LiveExample example={histogramBasic} gallery="finance/returns-histogram" />

## Binning Values

`binData(values, options?)` sorts numbers into bins, with the same rules as d3-array's [`bin`](https://d3js.org/d3-array/bin):

```ts
import { binData } from "victory-native";

const bins = binData([1, 2, 3, 4, 5, 6, 7, 8, 9]);
// [
//   { x0: 0, x1: 2, x: 1, count: 1, values: [1] },
//   { x0: 2, x1: 4, x: 3, count: 2, values: [2, 3] },
//   { x0: 4, x1: 6, x: 5, count: 2, values: [4, 5] },
//   { x0: 6, x1: 8, x: 7, count: 2, values: [6, 7] },
//   { x0: 8, x1: 10, x: 9, count: 2, values: [8, 9] },
// ]
```

Each `HistogramBin` has:

- `x0` and `x1`: the bin's edges. A bin holds the values from `x0` up to, but not including, `x1`; the last bin includes `x1` too.
- `x`: the bin's center, `(x0 + x1) / 2`, where its bar is drawn.
- `count` and `values`: how many values fell in the bin, and which.

The `BinDataOptions` are:

- `thresholds`: a bin count, or the edges between bins.
  - A count (the default is Sturges' formula, `ceil(log2(n)) + 1`) is a hint, as for axis ticks: the extent of the values is rounded out to nice numbers and split at nice, evenly spaced edges, so every bin has the same width. With a `domain`, the domain is split at nice edges instead and is not rounded out, so the first and last bins are narrower when its ends are not on an edge.
  - An array of numbers sets the edges between bins exactly; the bins can then have different widths.
- `domain`: the `[min, max]` range to bin. Values outside it are dropped. It defaults to the extent of the values, rounded out to nice numbers when `thresholds` is a count.

`NaN` and infinite values are dropped. No values give no bins (`[]`), and values that are all the same give one bin, `[v, v]`.

## Drawing the Histogram

With a bin count, the bins are evenly spaced, so a band layout with no inner padding draws bars that are exactly one bin wide and touch. This is the chart from the example at the top; its Code tab has the whole component:

```tsx
const bins = binData(RESPONSE_TIMES_MS);

<CartesianChart
  data={bins}
  xKey="x"
  yKeys={["count"]}
  categoryLayout="band"
  xAxis={{ font, formatXLabel: (x) => `${x} ms` }}
  yAxis={[{ font }]}
>
  {({ points, chartBounds }) => (
    <Bar
      points={points.count}
      chartBounds={chartBounds}
      innerPadding={0}
      color="#30d158"
    />
  )}
</CartesianChart>;
```

`categoryLayout="band"` gives each value one band, the distance between neighbouring bin centers, which is the bin width, so the first and last bars are whole. See [band layout](../cartesian-chart.md#band-layout).

To show which bin is pressed, pass a [`useChartPressState`](../chart-gestures.mdx) state to `chartPressState`, read the pressed datum's index from `state.matchedIndex`, and look the bin up with `bins[index]`.

## Bins of Different Widths

Explicit, uneven `thresholds` give bins of different widths. `Bar` draws every bar the same width, so draw these with a path from each bin's edges instead. Here the x axis is linear, its domain is the bins' full extent, and each bin is a rectangle from `xScale(x0)` to `xScale(x1)`:

```tsx
const bins = binData(AGES, {
  thresholds: [18, 25, 35, 50, 65],
  domain: [0, 100],
});

<CartesianChart
  data={bins}
  xKey="x"
  yKeys={["count"]}
  domain={{ x: [0, 100], y: [0] }}
>
  {({ xScale, yScale }) => {
    const builder = Skia.PathBuilder.Make();
    for (const bin of bins) {
      const left = xScale(bin.x0);
      const top = yScale(bin.count);
      builder.addRect(
        Skia.XYWHRect(left, top, xScale(bin.x1) - left, yScale(0) - top),
      );
    }
    return <Path path={builder.build()} color="#30d158" />;
  }}
</CartesianChart>;
```

The example below also puts the x axis ticks on the bin edges with `tickValues`:

<LiveExample example={histogramUnevenBins} />

With bins of different widths, a bar's area is what the eye compares. To make area proportional to count, plot the density, `count / (x1 - x0)`, instead of the count.

**Gallery examples:** [Daily returns](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/returns-histogram.tsx) shows the pressed bin. See the [Gallery](../../gallery.md) for more.

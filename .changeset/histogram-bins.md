---
"victory-native": minor
---

Add `binData(values, options?)` for histograms, with the types `HistogramBin` and `BinDataOptions` (#395). It bins numbers as d3-array's `bin` does. By default it makes nice, uniform bins over the niced extent of the values, with a bin count from Sturges' formula. `thresholds` (a bin count, or the edges between bins) and `domain` (the range to bin) are each optional; values outside `domain` are dropped. Each bin includes its lower edge and excludes its upper one, except the last, which includes both; non-finite values are dropped. Each bin has `x0`, `x1`, its centre `x`, `count` and `values`. Chart it with band layout and no padding so the bars touch:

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

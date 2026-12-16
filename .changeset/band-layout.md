---
"victory-native": minor
---

Add `categoryLayout?: "point" | "band"` to `CartesianChart` (#546, #679). The default, `"point"`, is unchanged: the first and last values sit on the plot edges, so their bars are cut in half. With `"band"`, each value on the `xKey` axis (the category axis on screen y for a horizontal chart) gets a band one step wide, and the bars at the ends are whole:

- The step is one category on a categorical axis, and the smallest gap between values on a numeric, time or utc axis. Each domain end the chart derives (from the data or from `tickValues`) widens by half a step; an explicit `domain.x` end is kept as given. A single value keeps today's domain and its band is the whole plot.
- `Bar`, `StackedBar`, `HorizontalBar`, `HorizontalStackedBar`, their path hooks and `useBarWidth` take `(1 - innerPadding)` of the step; `BarGroup` and `HorizontalBarGroup` take `(1 - betweenGroupPadding)` of it as the group slot; `Candlestick` takes `candleRatio` of it. An explicit `barWidth` (or `candleWidth`) wins, then `barCount` (or `candleCount`), then the band. Bars stay centred on their points, and a static `viewport` zoom widens the bands with it. `getBarWidth` has no chart context, so it keeps point layout; use `useBarWidth` inside the chart.
- `transformConfig.panBounds: "data"` reaches the outer edges of the end bands, so they pan fully into view.
- Lines, areas and scatter points sit at the band centres, which lines them up with the bars in a combined chart.
- A log or factory x axis has no uniform step: it keeps point layout, with one development warning.

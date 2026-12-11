---
"victory-native": major
---

Charts that share one `transformState` now show the same window, each on its own plot area. This changes charts whose plot areas differ, for example because their y axis labels have different widths. A lone chart, and synced charts with equal plot areas, do not change.

- The charts line up at any zoom. Before, every chart drew one pixel matrix, and a left-edge difference of `d` pixels offset the content by `(zoom − 1) × d`.
- `state.matrix` is the matrix of the first chart, in mount order, that has a layout. The other charts draw another matrix. Code in a child of another chart that reads `state.matrix` gets the first chart's pixels: read that chart's `useCartesianTransformContext()` instead, or compute the matrix from `state.window` and the chart's `chartBounds` (the migration guide has the formulas).
- On a chart that is not that first chart, the `tx` and `ty` of `useCartesianTransformContext()` and the scales given to `onScaleChange` describe that chart's own matrix, not `state.matrix`. `kx` and `ky` are the same on every chart.
- A pan on one chart moves the other charts by the same fraction of their own plots, not by the same pixels. A pinch keeps the point under the fingers on the pinched chart; the other charts zoom about the same fraction of their own plots.
- A write to `state.matrix` is read on the plot area of the first chart that has a layout. When that chart unmounts or loses its layout, the chart writes `state.matrix` again for the next chart's plot area, with no gesture. A Reanimated animation on `state.matrix` that runs across that moment jumps; on synced charts use `setViewport` or `resetViewport` with `animate`.
- When every chart on a state unmounts and a chart with another plot area mounts on it, the new chart shows the window the state had. Before, it drew the old pixel matrix.

**Migration:** in a child of a chart that is not the first, read `useCartesianTransformContext()` instead of `state.matrix`, or compute the matrix from `state.window` and that chart's `chartBounds`. To animate synced charts, use `setViewport` or `resetViewport` with `animate`.

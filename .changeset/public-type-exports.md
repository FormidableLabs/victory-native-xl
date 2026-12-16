---
"victory-native": minor
---

Export `CartesianChartProps`, `PolarChartProps`, `ChartTransformState`, `ChartPressStateInit`, `ViewportMoveOptions`, `AxisScaleType`, and the axis and frame config types as `XAxisConfig`, `YAxisConfig` and `FrameConfig`. `setViewport` takes a `ViewportInput`: a `Date` is accepted on `x` only, and `y` takes numbers in the first y axis's units. A chart's `ref` accepts `CartesianChartRef<typeof state>` as well as `CartesianChartRef<typeof state | undefined>`.

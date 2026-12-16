---
"victory-native": minor
---

Add `usePolarChartContext()` for children of `PolarChart` (#519). It returns `{ canvasSize }` (type `PolarChartContextValue`): the size the chart's canvas lays out with, so custom Skia drawing and overlays inside a pie or donut can position themselves. It throws outside a `PolarChart`. The value keeps its identity while the size is unchanged.

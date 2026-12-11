---
"victory-native": patch
---

Keep React off the per-frame path while panning and zooming a `CartesianChart`. Axes, tick labels, and grid lines now follow the gesture on the UI thread in the same frame as the chart content, so they no longer trail it (#538). The chart, its axes, and its gestures no longer re-render on every frame of a pan (#521, #505). A `labelRenderer` label's `canFitContent` is computed when the axes render, not every frame; while the view moves, the label hides once it leaves the range where it fits, as built-in labels do. A y label that did not fit (and that the renderer drew anyway) shows while its tick is inside the plot, so at rest the chart shows the same labels as without a transform.

`useCartesianTransformContext` and `onScaleChange` now update at the same cadence as the ticks, not every frame; the details are under the major changes.

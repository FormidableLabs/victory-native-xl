---
"victory-native": minor
---

Add `transformConfig` to `PolarChart`, as on `CartesianChart`, for charts with a `transformState`.

- `pan` (enabled, dimensions and activation options) and `pinch` (enabled and dimensions) configure the pan and zoom gestures.
- `zoomLimits` limits the scale factor per screen axis relative to the unzoomed chart, for example `{ x: { min: 1, max: 4 }, y: { min: 1, max: 4 } }`.
- `panBounds: "canvas"` stops a pan at the canvas edges, and centres a view zoomed out past the canvas. A polar chart has no data units, so the Cartesian `[min, max]` and `"data"` pan bounds do not apply.
- Limits apply to gestures and to writes to `transformState.matrix`. Charts without `transformConfig` behave as before.

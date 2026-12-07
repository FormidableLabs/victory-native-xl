---
"victory-native": minor
---

Add pan bounds and zoom limits to `CartesianChart`'s `transformConfig`, and expose the viewport on the transform state.

- `transformConfig.panBounds` limits panning per axis to a range in that axis's data units (converted through the chart's scales, so log scales work) or to `"data"`, the extent of the plotted points. Bounds never move the unzoomed chart: a pan stops at the bound or at the edge of the unzoomed plot, whichever is further out, and only a view zoomed out past both is centred on the bounds.
- `transformConfig.zoomLimits` limits zooming per axis with `min` and `max` scale factors relative to the unzoomed chart. A pinch that reaches a limit stops there and keeps the point under the fingers in place, unless a pan bound then moves the view.
- `transformConfig.overscroll` sets what a pan does at a pan bound; the default, `"clamp"`, stops it there.
- Bounds and limits apply to gestures and to direct writes to `state.matrix`. When they change while the view eases into place (a snap, a rubber-band spring-back, an animated `setViewport`), the view eases on from where it is to the new limits, without a jump, and a snap or `setViewport` keeps its target through every change. A momentum glide goes on while the view is inside the new limits; otherwise it eases into them.
- `useChartTransformState`'s state now has `window` (the visible part of the plot per axis, as fractions of the unzoomed plot) and `phase` (`"idle"`, `"gesturing"` or `"settling"`); what that means for a transform state built by hand, and for `origin` and `offset`, is under the major changes.

Both are opt-in; charts without them pan and zoom without limits, as before.

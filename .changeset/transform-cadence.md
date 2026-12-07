---
"victory-native": major
---

`useCartesianTransformContext` and `onScaleChange` on a `CartesianChart` with a transform now update when the axes need a new set of ticks (the view has moved more than a quarter of its width or height, or its visible span has changed by more than 10%, since the last set) or the plot area is resized, and once more when the view comes to rest, instead of every frame (#521). They lag while the view moves and are exact once it stops: after a gesture and any glide, snap or spring-back that follows, after an animated `setViewport`, and after a write to `state.matrix`, also one a Reanimated animation makes. **Migration:** for values that follow the view every frame, read `state.window` or `state.matrix` from `useChartTransformState` on the UI thread.

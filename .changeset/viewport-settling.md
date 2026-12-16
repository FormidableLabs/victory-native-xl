---
"victory-native": patch
---

`transformState.phase` reads `"settling"` while writes to `transformState.matrix` go on (from your code or a Reanimated animation), then `"idle"` a frame after the last one; the axes, `onScaleChange` and `useCartesianTransformContext` catch up then. A change to `transformConfig.panBounds` or `transformConfig.zoomLimits` that moves a view at rest reaches `onScaleChange` and `useCartesianTransformContext` as well, so they are exact whenever the view is at rest. Charts that share one `transformState` settle once.

- A chart that unmounts during a pan or a pinch sets `phase`, `panActive` and `zoomActive` back, so a chart sharing its `transformState` is no longer left at `"gesturing"`.
- A finger landing on the chart, or on any chart that shares its `transformState`, stops a settle where it is.

---
"victory-native": minor
---

Add `transformConfig.momentum` and `transformConfig.overscroll: "rubberBand"` to `PolarChart`, with the same behaviour as on `CartesianChart`: a flick keeps the chart gliding until it slows or reaches a pan bound, and a pan past a bound is resisted and springs back. Both need the pan; `momentum` with the pan disabled warns in development and is ignored. Snapping stays Cartesian-only.

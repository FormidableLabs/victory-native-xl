---
"victory-native": patch
---

Compare `CartesianChart`'s axis props by value. Inline `xAxis`, `yAxis` and `frame` objects, and an inline `axisOptions` without `axisScales`, no longer rebuild the scales and points on every render, and an inline `yKeys` array is compared by its keys, so `yKeys={["a", "b"]}` no longer does either. Functions (for example an inline `formatXLabel`) and fonts still compare by identity, so a chart with an inline callback in its axis props runs the transform on each render as before.

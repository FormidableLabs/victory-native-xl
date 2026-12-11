---
"victory-native": major
---

`ChartTransformState` has two new required fields, `window` (the visible part of the plot per axis, as fractions of the unzoomed plot) and `phase` (`"idle"`, `"gesturing"` or `"settling"`). A transform state built by hand, without `useChartTransformState`, must now include both as shared values: without them it fails to typecheck and throws at runtime. `origin` and `offset` are deprecated and no longer written. **Migration:** add `window` and `phase` shared values to a transform state built by hand, and read `window` or `state.matrix` instead of `origin` and `offset`.

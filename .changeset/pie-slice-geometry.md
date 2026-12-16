---
"victory-native": patch
---

Fix `Pie.Chart` edge cases. A single value over a partial `circleSweepDegrees` (a gauge) now draws as a partial arc instead of an inverted full circle, and data whose values sum to zero gets empty slices instead of `NaN` angles. Slice paths are no longer rebuilt on every parent render while `data` keeps its identity, and slice animations no longer restart on a render that leaves the slices unchanged.

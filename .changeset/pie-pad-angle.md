---
"victory-native": minor
---

`Pie.Chart` takes `padAngle` (degrees, default 0): a gap between neighbouring slices, taken out of each positive slice's slot, half at each end (#537). On a partial `circleSweepDegrees` the first and last slices are inset the same way, so each end of the sweep also shows half a gap. The drawn angles stay proportional to the values (as in d3's pie), the gap edges are radial, and a pad larger than the sweep allows is clamped. With fewer than two positive slices there is no pad. `PieSliceData` gains an optional `padAngle`; `startAngle`, `endAngle` and `sweepAngle` remain the slice's slot, so `Pie.Label` stays at its middle, `Pie.SliceAngularInset` draws at the gap middles, and a press in a gap selects the slice whose slot holds it. Charts without `padAngle` draw exactly as before.

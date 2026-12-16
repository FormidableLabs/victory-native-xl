---
"victory-native": minor
---

Bar labels know which bar they label (#587, #528):

- `formatLabel` on `Bar` and `HorizontalBar` labels receives a second argument, a `BarLabelContext`: `datumIndex` (the index in `points`), `seriesIndex`, `xValue` (the datum's `xKey` value, epoch milliseconds for a `Date` column) and, on range bars, `lowerValue`. One-argument formatters keep working.
- `BarGroup.Bar` and `HorizontalBarGroup.Bar` take `labels`, with the same shape as `Bar`'s. Each label is centred on its own bar, and `seriesIndex` is the child's order in the group.
- `BarLabelConfig` and `BarLabelContext` are exported from the package root.

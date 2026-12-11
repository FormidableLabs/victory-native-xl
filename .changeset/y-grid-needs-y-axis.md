---
"victory-native": major
---

A `CartesianChart` with no `yAxis` and no `axisOptions` no longer draws y grid lines, as the docs say. In 44.x it drew grey horizontal grid lines at the default ticks anyway, also when only `xAxis` was set. **Migration:** add `yAxis={[{}]}` to keep the grid.

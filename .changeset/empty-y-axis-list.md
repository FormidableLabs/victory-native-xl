---
"victory-native": patch
---

`CartesianChart` reads an empty `yAxis` array as no `yAxis`. Before, `yAxis={[]}` type-checked but the chart threw `Cannot read properties of undefined (reading 'yScale')`. Now it draws what a chart with no `yAxis` draws.

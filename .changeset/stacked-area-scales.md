---
"victory-native": patch
---

`StackedArea` and `useStackedAreaPaths` now add the layers' values, not their canvas heights, for the points the chart builds. The top of each layer is at the sum of the values up to it, so stacks are right on a log, square-root or other nonlinear y scale. On a linear scale they draw as before when `y0` is the canvas y of the value 0. With a `y0` below that, for example `chartBounds.bottom` with bottom `domainPadding` or a y domain that does not start at 0, each layer above the first used to sit too high by that distance; it now sits on the layer below. A layer also draws on a log x axis that has a row at or below 0: that row is a gap instead of hiding the whole layer. When any point is one you build yourself in canvas coordinates, the whole stack still adds canvas heights.

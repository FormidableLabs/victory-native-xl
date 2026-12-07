---
"victory-native": patch
---

Compare `CartesianChart`'s `padding` and `domainPadding` by value. An inline `padding={{ left: 8 }}` or `domainPadding={{ left: 10, right: 10 }}` no longer runs the data transform again, rebuilds the points and paths, or restarts path animations on every render. `domain`, `viewport`, and `transformConfig.panBounds` and `zoomLimits` are compared by value too. To change any of these props, pass a new object: the chart does not see an object changed in place.

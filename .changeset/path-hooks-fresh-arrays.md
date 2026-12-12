---
"victory-native": patch
---

`useStackedBarPaths` and `useHorizontalStackedBarPaths` compare an inline `colors` array by value, Skia colors included, so it no longer rebuilds the bar paths on every render. The path hooks (`useStackedAreaPaths`, `useStackedBarPaths`, `useHorizontalStackedBarPaths`, `useBarGroupPaths` and `useHorizontalBarGroupPaths`) use the points arrays you pass as they are, as in 44.x: a new array rebuilds the paths, so slices and copies made while rendering draw the current data. To keep the paths over a render that does not change the data, pass the same array, for example from `useMemo`. The marks (`StackedArea`, `StackedBar`, `BarGroup` and their horizontal forms) compare an inline list of the chart's layers layer by layer.

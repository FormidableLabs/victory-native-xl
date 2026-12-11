---
"victory-native": major
---

Indexes count in your `data` order. When `xKey` is numeric or on a time scale, the chart still draws a copy sorted by x, but every index it takes or reports is now the index of the datum in the `data` array you pass, not its position in the sorted copy. The array you pass is never changed.

This applies to `matchedIndex` on a press state, `initialSelectedIndex` and `onSelectionChange` in `useChartPressState`, the `select` action, `datumIndex` in `BarLabelContext`, `datumIndex` and `rowIndex` in `StackedBarOptionsContext` and `HorizontalStackedBarOptionsContext`, and `datumIndex` in the candlestick options context and `CandlestickGeometry`. The `key` of each path from `useStackedBarPaths`, `useHorizontalStackedBarPaths` and `useCandlestickPaths` is built from `datumIndex`, so it changes too. Data that is already sorted by x, or that has a string x, gets the same indexes as before. The `points` in the render function stay in x order, so an index from the chart is no longer a position in `points` when `data` is out of x order. **Migration:** if you mapped a sorted index back to your data, remove that step and read `data[index]`. To use a chart index as a position in `points`, sort `data` by x before you pass it.

---
"victory-native": minor
---

`CartesianChart` takes a readonly array in `data`, and readonly tuples in `domain`, `viewport`, `transformConfig.panBounds` and its ref's `setViewport` action, so these inputs typed `readonly` or written `as const` need no cast. Rows written `as const` give literal x types, which a press state from `useChartPressState` does not match; with a press state, type the rows (`const DATA: readonly Row[] = …`). The new `ChartTransformConfig` type names `CartesianChart`'s `transformConfig` prop, for a config declared outside JSX.

Readonly arrays also work in `yKeys`, `xAxis.tickValues`, `axisOptions.tickValues`, the `yAxis` list and each entry's `yKeys`, `tickValues` and `domain`, `PolarChart`'s `data`, the pan and pinch options of `transformConfig` (`dimensions` and the offset ranges), and the pan options of `chartPressConfig` (the offset ranges and `simultaneousWithExternalGesture`). Code that reads these fields back from a typed config, such as a `ChartPressPanConfig`, gets readonly arrays.

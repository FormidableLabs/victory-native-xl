---
"victory-native": minor
---

`PolarChart` takes a `ref`, as `CartesianChart` does. It receives `{ canvas, actions }` (type `PolarChartRef`): the Skia canvas ref, for snapshots (`null` in headless mode), and the chart's actions. From JS, prefer `ref.actions`; a shared-value `actionsRef` is still the way to call the actions from a worklet.

`PieSliceData` has an optional `index`: the slice's index in `data`, the same index a polar press state's `matchedIndex` reports. `Pie.Chart` sets it on every slice, and its render function types it as a `number`, so a highlight can compare `slice.index === state.matchedIndex.value` instead of labels. It is optional so that slices built by hand still type-check.

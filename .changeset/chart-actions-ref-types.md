---
"victory-native": patch
---

`CartesianChart`'s `actionsRef` and `ref` now accept refs typed without a press state (`CartesianActionsHandle`, `CartesianChartRef`), so a chart without `chartPressState` can take a ref for `setViewport` and `resetViewport`.

---
"victory-native": minor
---

Export the types the docs name in signatures and prop tables from the package root: `AreaRangePointsArray`, `StackedAreaPath`, `UseStackedAreaPathsArgs`, `CustomizablePathProps`, `PieSliceAngularInsetData`, `PieLabelRenderArgs`, `PathAnimationConfig`, `AxisLabelPosition`, `InputFieldType`, `GestureHandlerConfig` and `ChartTransformStateConfig`. They were not exported. The docs called two of them `UseStackedAreaPathArgs` and `LabelPosition`; they are exported as `UseStackedAreaPathsArgs` and `PieLabelRenderArgs`.

---
"victory-native": minor
---

Add `baseline?: number` to `Bar`, `HorizontalBar`, `BarGroup` and `HorizontalBarGroup`, and as a trailing argument of `useBarPath` and `useHorizontalBarPath` (#502). It is in value-axis data units and defaults to 0, so charts that do not set it are unchanged. Each bar spans from the baseline to its value, and the rounded corners go on the end away from the baseline. Horizontal bar labels, and `"left"`/`"right"` labels on vertical bars, measure from it. The baseline does not change the domain, and stacked bars still stack from 0. A baseline the value axis cannot place (for example 0 on a log axis, or a value a custom scale maps to a non-finite pixel) falls back to the plot edge at the value-axis domain minimum.

To start bars on the first y axis at the bottom of the plot whatever the domain, pass `baseline={yScale.invert(chartBounds.bottom)}`.

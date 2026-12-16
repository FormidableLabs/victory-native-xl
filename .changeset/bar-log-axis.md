---
"victory-native": patch
---

Bars on a log value axis now draw. Their default base, 0, has no place on a log scale, so in 44.x `Bar`, `HorizontalBar`, `BarGroup`, `HorizontalBarGroup` and their path hooks drew nothing there. They now draw from the plot edge at the value-axis domain minimum (the bottom, or the left on a horizontal chart, unless the domain is inverted). `StackedBar` and `HorizontalStackedBar` still stack from 0, so their first segment does not draw on a log axis.

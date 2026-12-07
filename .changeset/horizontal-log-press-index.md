---
"victory-native": patch
---

Horizontal charts on a log value axis (`xAxis={{ scale: "log" }}` or `axisOptions.axisScales.xAxisScale: "log"`, with `orientation="horizontal"`) now draw without `domain.x`: the value axis domain no longer includes 0, which a log scale cannot place, so bars and points that drew nothing now draw. Horizontal stacked bars on such an axis also report the pressed segment correctly: the press read the value axis as linear, so `yIndex` could name a later segment than the one under the finger. With `domainPadding` that takes the whole plot, a press reports no segment. The first segment of a `HorizontalStackedBar` still does not draw on a log axis, because the stack starts at 0.

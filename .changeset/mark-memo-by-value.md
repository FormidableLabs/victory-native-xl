---
"victory-native": patch
---

Compare user-supplied objects in bar marks by value. An inline `roundedCorners` object, inline `points` and `colors` arrays on `StackedBar` and `HorizontalStackedBar`, and the points `BarGroup` and `HorizontalBarGroup` collect from their bars no longer rebuild the bar paths or restart the path animation on every render. `StackedBar` with no `barOptions` and `StackedArea` with no `areaOptions` also keep their paths over a render with no prop change. An inline `candleColors` object on `Candlestick` no longer rebuilds the candle paths.

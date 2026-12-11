---
"victory-native": patch
---

Report the correct `yIndex` when pressing vertical stacked bars. The touched value is now read through the chart's y scale, so `yIndex` is right when the plot has top padding, the y domain does not start at zero, segments are negative, or the y axis is logarithmic. Touches above or below every segment report `-1`, as horizontal stacked bars already did. `matchedIndex` and the press values and positions are unchanged.

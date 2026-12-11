---
"victory-native": patch
---

Size a secondary y axis's label column for the labels it draws. A `yAxis` entry after the first, without `tickValues`, draws the first axis's ticks mapped to its own scale, but the chart reserved its column from a different set of ticks, so its labels could overflow the column. The column now fits the drawn labels, and `tickCount: 0` on such an axis hides its labels and tick marks as it does on the first axis.

---
"victory-native": major
---

Log axes draw fewer ticks. A log scale over a few decades generates a tick for every subdivision (1, 2, 3 … 9, 10, 20 …), which drew overlapping labels and dense grid lines. Generated ticks are now thinned by the scale's own `tickFormat`: a tick it leaves unlabeled is dropped, so with the default tick count a domain of `[1, 1024]` draws 1, 10, 100, 1000 and `[1, 100]` draws 1, 2, 10, 20, 100. If thinning would leave fewer than 2 ticks, none are dropped. This applies to the `"log"` preset and to scale factories that have a `tickFormat`, on x and y, with or without a viewport or transform. Linear, time and other scales are unchanged. **Migration:** to keep the 44.x ticks, or minor grid lines on a log axis, pass `tickValues` and leave `tickCount` unset (or set it to the list's length).

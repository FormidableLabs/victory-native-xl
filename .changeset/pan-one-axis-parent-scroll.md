---
"victory-native": patch
---

A chart whose `transformConfig.pan.dimensions` is only `"x"` no longer blocks a parent `ScrollView`: a one-finger vertical drag that moves more than 10 px fails the pan and scrolls the parent, and a horizontal drag still pans the chart once it moves 10 px. A `"y"`-only pan does the same for a horizontal drag. With the pinch enabled, a second finger keeps the pan, so a pinch that drifts across the axis still zooms. Set `activeOffsetX` and `failOffsetY` (or `activeOffsetY` and `failOffsetX`) in the pan config to choose other distances.

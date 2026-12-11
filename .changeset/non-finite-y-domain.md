---
"victory-native": patch
---

A y value that is `NaN` or infinite no longer changes the domain the chart derives from the data. Before, one such value made the whole axis fall back to the empty-data domain, so the valid values were drawn outside the plot. The value is now a gap, and the domain comes from the finite values. This applies to y axes and to the value axis of horizontal charts.

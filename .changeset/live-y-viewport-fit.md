---
"victory-native": patch
---

Under a static `viewport.y` with a live pan/zoom transform, y-axis labels now fit as they do without a transform, so the chart at rest shows the same labels as a chart without one. Previously the label on the plot's bottom edge could show, and with `enableRescaling` the label on the top edge could hide. Charts without `viewport.y` are unchanged. Labels from a `labelRenderer` follow the same edge rule, so a label whose tick sits on a plot edge no longer hides under a live transform.

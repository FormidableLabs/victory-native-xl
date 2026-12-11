---
"victory-native": patch
---

Place x axis labels from the plot's edges. With a y `viewport` narrower than the data, inset x labels and labels on a top x axis were placed from the ends of the full y domain, outside the plot, so they did not show; they now sit at the plot edge with the tick marks, as without a viewport. An x axis `title` now sits past rotated outset labels (`labelRotate`) instead of running into them; the chart already reserved that room.

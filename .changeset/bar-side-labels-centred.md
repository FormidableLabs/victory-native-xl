---
"victory-native": patch
---

`"left"` and `"right"` labels on `Bar` center on their bar. Their middle was taken between the value end and the plot bottom, plus half the plot's top inset, so they sat low on a chart with a top inset, and beside no bar when the bar did not start at the plot bottom (a value domain that crosses 0 or lies below 0, or an inverted domain). The middle is now between the value end and the bar's base (held inside the plot), and the text is centered on it, as on `HorizontalBar`. So on every chart the text moves down a third of its font size. `"top"` and `"bottom"` labels are unchanged.

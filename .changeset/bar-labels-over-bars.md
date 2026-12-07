---
"victory-native": patch
---

`Bar` and `HorizontalBar` draw their labels over their bars. A label inside its bar (a `"bottom"` label, or a `"top"` label on a negative bar) or over a neighbouring bar was hidden; it is now visible. Give such a label a `color` that contrasts with the bar.

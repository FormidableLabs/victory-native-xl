---
"victory-native": patch
---

`Bar`, `HorizontalBar`, `BarGroup`, `HorizontalBarGroup`, `StackedBar` and `HorizontalStackedBar` now round the value end of each bar (or stacked segment) on an inverted value domain (such as `domain={{ y: [25, -5] }}`); in 44.x they rounded the baseline end there. The rounded end is now taken from the bar's pixels rather than the sign of its value. Charts with a non-inverted value domain draw exactly as before.

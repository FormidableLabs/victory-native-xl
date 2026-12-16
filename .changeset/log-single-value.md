---
"victory-native": patch
---

A log axis with a single value now spans a decade either side of it and keeps its sign. Near the ends of the number range, where a decade on one side cannot be represented, the axis ends at the value on that side. A single x value on a log axis spanned one unit either side before, so a negative value close to 0 was replaced by a positive domain and not drawn. A y axis with one negative value no longer runs in the opposite direction to one with two.

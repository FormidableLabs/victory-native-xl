---
"victory-native": patch
---

`StackedBar` and `HorizontalStackedBar` count their bars from the first layer that has points. A stack whose first layer was empty drew every bar 0 px wide.

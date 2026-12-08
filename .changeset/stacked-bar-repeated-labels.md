---
"victory-native": patch
---

`StackedBar` and `HorizontalStackedBar` stack each row of `data` on its own. Two rows with the same label, drawn at two category positions, merged into one stack before, so their segments were drawn at the wrong heights and a tap could select a different segment from the one under it. When any layer holds points you build yourself, the layers still stack by label.

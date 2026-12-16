---
"victory-native": major
---

`StackedArea`, `StackedBar` and `HorizontalStackedBar` take no `children`. In 44.x their props allowed children, but these marks never drew them. **Migration:** remove the children. To draw something inside each layer or segment, for example a gradient, return it as `children` from `areaOptions` (`StackedArea`) or `barOptions` (`StackedBar`, `HorizontalStackedBar`).

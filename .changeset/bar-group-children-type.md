---
"victory-native": patch
---

`BarGroup` accepts one `BarGroup.Bar` child, and children in a condition such as `{show && <BarGroup.Bar points={…} />}`. Its `children` were typed as an array of elements, so these did not compile. They now have the same type as `HorizontalBarGroup`'s. The chart already drew them correctly.

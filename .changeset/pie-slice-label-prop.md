---
"victory-native": patch
---

`Pie.Slice`'s `label` prop draws the slice's label. It was typed but never read, so only a `Pie.Label` child drew a label. It takes the props of `Pie.Label` (`font`, `radiusOffset`, `color`, `text`, `children`); a `Pie.Label` child replaces it.

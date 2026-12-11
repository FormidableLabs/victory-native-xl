---
"victory-native": minor
---

Add `minBarLength?: number` (pixels, default 0) to `Bar`, `HorizontalBar`, `BarGroup` and `HorizontalBarGroup` (#320). A bar shorter than this is drawn `minBarLength` long from its base toward its value's side, so small values stay visible and a `tap.target: "mark"` tap hits the bar as drawn. A value equal to its base (the `baseline`, 0 by default) grows toward larger values: up, or right on a horizontal chart, unless the value domain is inverted. Null values still draw nothing, range bars grow from their lower end, and labels sit on the drawn end. Stacked bars do not take it.

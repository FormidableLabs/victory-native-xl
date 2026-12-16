---
"victory-native": patch
---

`AreaRange` now breaks cleanly where either edge has no value. Each band on either side of a gap is filled between its own upper and lower edges, so a missing upper value no longer fills the chart above the band, up to its top edge. With `connectMissingData`, each edge bridges only its own missing values. The lower edge now follows the curve the same way an area's baseline does, so step and smooth curves draw the band as d3-shape does.

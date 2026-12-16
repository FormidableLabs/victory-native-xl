---
"victory-native": patch
---

`Pie.Slice animate` now tweens each slice's angles and radii and rebuilds its path every frame, instead of morphing paths that snap halfway when a slice's angle changes (#632). A new target starts from the frame on screen. Slices are matched by index: a slice at an index added after the chart's first render grows in from zero width at the end of the previous sweep (from `startAngle` when the chart had no data yet) while its neighbours make room, and a slice whose index is removed disappears at once. A spring that overshoots never makes a radius negative or the hole wider than the slice. Labels still jump to their new positions.

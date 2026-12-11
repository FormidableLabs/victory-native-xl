---
"victory-native": patch
---

A `BarGroup.Bar` rendered outside a `BarGroup` now draws nothing, as `HorizontalBarGroup.Bar` already did. Before, it threw an "Invalid path" error from Skia.

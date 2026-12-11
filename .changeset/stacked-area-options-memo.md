---
"victory-native": patch
---

`StackedArea` and `useStackedAreaPaths` keep their paths when `areaOptions` is an inline function. A new function on each render rebuilt every layer's path and restarted the area animation; now only the options are read again, so new options still apply.

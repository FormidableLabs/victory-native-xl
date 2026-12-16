---
"victory-native": minor
---

`StackedArea` now applies `connectMissingData`. In 44.x the prop was typed but ignored. With `connectMissingData`, a missing value between two present values of its layer takes the value on the straight line between them, and the layers above sit on that bridged height. Leading and trailing missing values stay open. `useStackedAreaPaths` takes the same `connectMissingData` option.

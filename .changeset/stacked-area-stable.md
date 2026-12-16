---
"victory-native": patch
---

`StackedArea` compares inline `points` and `colors` arrays by value (the points arrays by identity), so inline literals no longer rebuild the area paths on every render. `useStackedAreaPaths` does the same for an inline `colors` array. A layer with more points than the JavaScript engine accepts as function arguments (about 100,000 or more) no longer throws "Maximum call stack size exceeded".

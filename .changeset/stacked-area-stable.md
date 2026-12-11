---
"victory-native": patch
---

`StackedArea` and `useStackedAreaPaths` compare inline `points` and `colors` arrays by value (the points arrays by identity), so an inline literal no longer rebuilds the area paths on every render. A layer with more points than the JavaScript engine accepts as function arguments (about 100,000 or more) no longer throws "Maximum call stack size exceeded".

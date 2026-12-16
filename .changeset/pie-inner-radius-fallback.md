---
"victory-native": patch
---

`Pie.Chart`: an `innerRadius` that does not parse as a finite number now draws a full pie and warns once in development, instead of passing `NaN` to the slice paths.

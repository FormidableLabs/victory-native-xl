---
"victory-native": patch
---

Charts read each data value through one type check. Typed data is unchanged. Data that the types reject (for example an untyped API response) changes as follows:

- A Cartesian y value that is not a number, `null` or `undefined` (for example the string `"5"`) is still a gap. `points[key][i].yValue` (and `y` on a vertical chart) is now `null`, not the original value. A bar label for it is now empty, and `formatLabel` gets `null`; before, it showed the string at a wrong position.
- A Cartesian x value that is not a number, string or `Date` (for example `null`) is kept as `String(value)`. `points[key][i].xValue`, the press state's `x.value`, `formatXLabel`, a horizontal chart's `formatYLabel` and label renderers get that string. On a horizontal chart an `undefined` category is now labelled `"undefined"`, not with its index.
- A polar chart compares its labels as numbers or strings when it checks whether the data changed. A `Date` label that is rebuilt on each render no longer resets the press state.

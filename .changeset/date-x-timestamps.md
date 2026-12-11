---
"victory-native": major
---

Fix charts whose x column holds `Date` values (#591, #227). On native the chart threw "[Worklets] Cannot copy value of type `Date`" as soon as it mounted, and press state could not hold the date. A `Date` now crosses to the UI thread as its epoch milliseconds (`date.getTime()`; an Invalid Date becomes `NaN`):

- Chart press state `x.value` and each point's `xValue` in the `points` render argument hold epoch ms for a `Date` column. Read a date back on the JS thread with `new Date(value)`. On web, where these held a `Date`, they now hold a number too.
- `formatXLabel` and a `labelRenderer` still receive a `Date` for a `Date` column, as does a horizontal chart's category axis `formatYLabel`, so existing label code keeps working.
- Without a time scale the points keep index spacing and input order, as before, and on a vertical chart a development warning suggests `xAxis.scale: "utc"` to space them by time.

**Migration:** where code calls `Date` methods on press `x.value` or `points[].xValue`, wrap the value in `new Date(value)`.

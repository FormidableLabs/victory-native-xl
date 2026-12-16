---
"victory-native": minor
---

Set the scale type per axis, including time scales for dates on the x axis (#384, #591).

- `xAxis.scale` takes `"linear"`, `"log"`, `"time"` or `"utc"` (exported as `XAxisScaleType`), and each `yAxis[i].scale` takes `"linear"` or `"log"`, so one y axis can be log while another stays linear. They take precedence over `axisOptions.axisScales`, which is deprecated but keeps working: replace `axisScales: { xAxisScale, yAxisScale }` with `xAxis.scale` and `scale` on each y axis. On a horizontal chart, `xAxis.scale` sets the value axis and `yAxis[i].scale` is ignored.
- `"utc"` (recommended) and `"time"` place x values by time instead of by index. The x column may hold `Date`s or epoch milliseconds; the data is sorted by time, and a single value spans a day each side. `"utc"` puts ticks on UTC calendar boundaries and gives the same result on every device; `"time"` uses the device's time zone, so ticks and labels follow local days and summer time. If any x value is not a valid `Date` or a finite number, the x values keep their input order and index spacing, as a `Date` column does without a time scale, and the chart warns in development; the default labels keep the time format. Time scales apply to vertical charts; on a horizontal chart they are ignored with a development warning.
- Without a `formatXLabel`, a time axis labels its ticks with the time scale's default format ("March", "Mar 08", "06 PM", "2026"); `formatXLabel` receives a `Date` for a `Date` column. Press state and `points` hold epoch ms on the UI thread; read a date on the JS thread with `new Date(ms)`.
- `domain.x`, `viewport.x`, `xAxis.tickValues` and `transformConfig.panBounds.x` accept `Date`s as well as numbers. `domain.x`, `viewport.x` and `transformConfig.panBounds.x` are compared by value, so inline `new Date(…)` in them does not reset the chart on re-render. Values read back (`state.window`, `onScaleChange`, render args) stay numbers. The `viewport` prop's type is exported as `ViewportInput`. Mixing `Date`s and numbers in one x column is meant for time scales; without one, a column with any `Date` labels every value as a `Date`.
- Charts that set no `scale` render as before.

Thanks to @denniske for #683, whose numeric-milliseconds design this follows.

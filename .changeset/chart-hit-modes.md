---
"victory-native": minor
---

Choose how a press, hover or tap finds its datum on a Cartesian chart (#460). Two optional settings, with types `ChartHitMode` and `ChartTapTarget`:

`chartPressConfig.hitMode` sets the rule for a press, hover and tap:

- `"category"` (the default): the nearest category along the category axis, as before.
- `"nearest"`: the nearest point of any y key, by distance on screen. Points sit where `points` places them, not at a stacked mark's drawn position. `yIndex` is the series that was hit. Under a zoom that differs on x and y, the distance is measured in screen px.

`chartPressConfig.tap.target` sets what a tap must hit. Unset, a tap finds what `hitMode` finds.

- `"lane"`: the drawn bar, candlestick or scatter point whose extent along the category axis holds the tap, so a tap above a short bar selects it. A tap between marks misses.
- `"mark"`: inside a drawn bar, candlestick or scatter point only, so a tap above a short bar misses. A scatter point is a circle for every point shape; under `transformConfig.geometry: "fixed"` its radius stays in screen px.

The press and hover never miss, so `tap.target` changes only taps. The two settings combine: `{ hitMode: "nearest", tap: { target: "mark" } }` scrubs to the nearest point, and a tap selects only on a drawn mark. Only `Bar`, `StackedBar`, `BarGroup`, their horizontal variants, `Candlestick` and `Scatter` are tap targets; lines, areas, labels, custom children and custom marks drawn with the path hooks (such as `useBarPath`) are not.

`tap.maxDistance` is the largest distance in screen px from the tap to what it finds: along the category axis for `"category"`, to the point for `"nearest"`, to the nearest lane edge for `"lane"`, and to the mark's outline for `"mark"`. It defaults to no limit, and to 0 with a `target`. A negative or `NaN` value uses the default.

`yIndex` follows `hitMode`. A tap selection keeps the stacked bar segment or, in `"nearest"` mode, the series under the tap as `yIndex`, also after a layout or `hitMode` change. A `BarGroup` member or a `Scatter` point reports the `yIndex` that `hitMode` gives, which is not always its own series. With `tap.target: "mark"` and the default `hitMode`, a tap on another series' segment of the selected stacked bar selects that segment; a tap on the selected segment clears it.

In development the chart warns once for a tap with a `target` that finds no tap target, for a negative or `NaN` `maxDistance`, for an unknown `hitMode` (it then uses `"category"`), and for an unknown `tap.target` (taps then use `hitMode`).

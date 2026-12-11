---
"victory-native": minor
---

Keep marks the same size on screen while you zoom with `transformConfig.geometry: "fixed"` (#510, #540).

- `"scale"` (the default) draws marks under the pan and zoom transform as before, so stroke widths, point sizes and corner radii grow with the zoom.
- `"fixed"` maps each mark's geometry through the transform instead, so positions and bar extents follow the zoom while stroke widths, `Scatter` point radii and bar corner radii stay in screen pixels, also under a zoom that differs on x and y. It covers `Line`, `Area`, `StackedArea`, `AreaRange`, `Scatter`, `Bar`, `BarGroup`, `StackedBar`, `Candlestick`, `HorizontalBar`, `HorizontalBarGroup` and `HorizontalStackedBar`. `minBarLength` and `minBodyHeight` are applied before the transform, so they follow the zoom like the bar and candle extents.
- Bar labels (`labels`) keep their font size and their offset from the bar under `"fixed"`. Axis labels keep their size under both settings, as before.
- Under `"fixed"`, a shader or gradient on a mark (for example a `LinearGradient` child) is placed in screen space, so the marks pan through it; under `"scale"` it moves and stretches with them.
- Custom children of the chart stay under the transform under both settings.
- With no transform, `"fixed"` draws exactly what `"scale"` draws. Only the scale and translation of the transform matrix are used.
- `"fixed"` adds little UI-thread time per frame. Bar labels under `"fixed"` cost more on the JS thread: with 300 labelled bars, each React commit took 2.3 to 2.8 times as long as under `"scale"` in our measurements.

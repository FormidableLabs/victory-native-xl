---
"victory-native": patch
---

A log axis whose domain or `viewport` has an end at 0, or ends of different signs, now draws. The end that is not positive is replaced: by the smallest positive value the axis holds below the other end, else by a tenth of the other end; with no positive end the axis uses `[1, 10]`. This applies to x and y on vertical charts and to the value axis of horizontal charts, which drew nothing for data such as `[0, 5, 10]`; there the 0 datum is a gap (`null`), as a vertical y value the scale cannot place already was. A y axis whose data includes 0 now spans its positive values instead of `[1, 10]`, so values above 10 are no longer drawn outside the plot. A y axis whose ends are both negative now draws, as a horizontal chart's value axis already did. The chart logs a development warning when it replaces an end, once per axis for the domain and once for the viewport.

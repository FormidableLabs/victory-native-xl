---
"victory-native": minor
---

Add axis tick marks and a fixed y axis label column.

- `xAxis` and `yAxis` accept `tickLength`, `tickPosition` (`"outset"`, `"inset"` or `"cross"`, exported as `AxisTickPosition`), `tickWidth` and `tickColor`. A positive `tickLength` draws a mark at each tick, independent of the grid lines (`lineWidth: 0` keeps them). Outset ticks are reserved and push outset labels out; inset ticks push inset labels in; cross ticks do both with half their length. Ticks follow pan and zoom and hide past the plot edges. The default `tickLength: 0` draws none, so existing charts are unchanged.
- `yAxis[i].labelWidth` reserves a fixed outset label column instead of the widest label, even when the axis has no labels, so charts placed one above another with different label lengths line up. Wider labels overflow away from the plot; inset labels are unaffected.

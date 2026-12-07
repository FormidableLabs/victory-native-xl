---
"victory-native": major
---

A press state's `yIndex` is the index in `yKeys` of the series it names, and a stacked segment is found by stacking every y key in `yKeys` order. A press state that tracked only some y keys, or listed them in another order than `yKeys`, stacked only its own keys in its own order: it could report the wrong segment, or the same `yIndex` for two segments. A press state that lists every y key in `yKeys` order reports the same `yIndex` as before. **Migration:** read the key as `yKeys[yIndex]`, not from the press state's keys. On a chart that draws a stack next to other series (a line over the bars), list the stacked keys first in `yKeys`, in stack order.

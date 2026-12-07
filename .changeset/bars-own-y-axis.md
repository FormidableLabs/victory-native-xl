---
"victory-native": major
---

Bars on a later y axis measure from that axis. `Bar`, `BarGroup.Bar`, `StackedBar` and the bar path hooks took their 0 from the first y axis, so a bar whose key is on another axis started at the first axis's 0, and a `StackedBar` stacked in the first axis's units. Each bar now uses the axis that places its key (the last `yAxis` entry whose `yKeys` lists it), and each `BarGroup.Bar` its own. Points you build yourself (for example with `map` and a spread) use the first axis as before; slices and filters of `points` keep their axis. Charts with one y axis are unchanged. **Migration:** if your app rescaled the values of such bars to fit the first axis's 0, remove the rescaling. To draw a bar on the first axis as in 44.x, give it a copy of its points, for example `points.vol.map((p) => ({ ...p }))`.

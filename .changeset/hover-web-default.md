---
"victory-native": major
---

On the web, `chartPressConfig.hover` is on by default for `CartesianChart` and `PolarChart` with a press state, when the browser's primary pointer can hover (a mouse or trackpad). A pointer over the chart now drives the first press state: `isActive` is `true`, and `matchedIndex`, `x` and `y` follow the pointer. Hover never selects. Phone browsers and native platforms do not change; set `hover: true` for an iPad or Android pointer. **Migration:** add `hover: false` to the chart's `chartPressConfig`, and keep its other keys, to keep the 44.x web behaviour.

Thanks to @adamhari for #694, whose hover work suggested hover on by default on the web, hover that survives a click, and a pie hover that misses the hole.

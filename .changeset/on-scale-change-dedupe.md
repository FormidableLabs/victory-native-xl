---
"victory-native": patch
---

`onScaleChange` no longer fires again when a chart under a non-identity `transformState` re-renders with unchanged scales. It compared the last base scales with the rescaled ones, so every effect run reported again, and an inline callback that set state could re-render without end. It now compares the rescaled domain and range by value with the last ones it reported, their outputs at three points inside the domain, and their ticks, both by default and at the axis's `tickCount`, so a scale change that keeps the domain and range (for example `yAxis[0].scale` from `"linear"` to a sqrt factory under a fixed `domain.y`, or a log factory's base from 10 to 2) still reports.

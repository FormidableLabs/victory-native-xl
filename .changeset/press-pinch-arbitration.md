---
"victory-native": patch
---

On a `CartesianChart` with a `transformState` and pinch enabled, a second finger that lands before the press activates now fails the press, so the pinch wins at any speed. Before, a pinch whose fingers stayed still for longer than the press's long-press delay (100 ms by default) became a press on Android. Once a press is active, a second finger still joins it as a second press state or is ignored, so two press states on a pinch chart are pressed one finger after the other. While the chart's own pan or pinch is active, a finger that lands never starts a press, on `CartesianChart` and `PolarChart`. So a second finger that lands during a one-finger pan zooms. On Android such a finger could start a press after its long-press delay and cancel the pan and the pinch. A press on another chart that shares the `transformState` is not affected.

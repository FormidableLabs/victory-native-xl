---
"victory-native": minor
---

Press and scrub on pie and donut charts (#252, #524, #622).

- `usePolarPressState()` returns `{ state, isActive, isSelected }`; the `PolarPressState` type is exported. Pass `state` (or an array of states, one per finger) to `PolarChart`'s new `chartPressState` prop. While a finger is down, `state.matchedIndex` and `state.value` hold the slice under the finger's angle from the centre, `state.angle` (degrees, 0 at 3 o'clock, clockwise) and `state.radius` hold the pointer, and `state.centroid` holds the slice's mid-angle, mid-radius point for placing a tooltip. `radius` and `centroid` are canvas pixels before the pan and zoom transform. Values stay after release; only `isActive` drops. A data change resets them, unless the state holds a selection.
- The slice is chosen by angle, so a press anywhere on a slice's spoke counts, inside the hole or past the edge too. A slice with a value of 0 or less is never chosen. With several `Pie.Chart`s in one `PolarChart` (rings), the ring nearest the press radius is used. Where rings overlap, the press takes the lower ring in draw order and a tap the topmost, also after a ring remounts.
- `PolarChart` also takes `chartPressConfig` (`{ pan }`, as on `CartesianChart`; by default the press activates after a 100 ms long press), `customGestures` and `gestureHandlerConfig`.
- Charts without `chartPressState` get no press gesture, and render and handle gestures as before.

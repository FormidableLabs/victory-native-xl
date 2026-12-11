---
"victory-native": minor
---

Polar charts can hold a selection that outlives the press, like Cartesian charts:

- `PolarPressState` has `isSelected`: the state holds a selection. When no finger drives it, the state shows its selected slice (inactive, with `matchedIndex` and `value`, and `angle`, `radius` and `centroid` at the middle of the slice on the first ring that draws it). A press on a selected state previews another slice and returns to the selection when it ends. A data change keeps the selection on the same `labelKey` value, and clears it when that label is gone. A selection made before the chart has data waits for it: `isSelected` is true and `matchedIndex` is that index, with every other value 0; data then shows it, or clears it and warns once in development when the index is out of range. An index that can never be a data index (negative, not an integer, `NaN` or infinite) selects nothing and warns once in development, with or without data.
- `usePolarPressState(options)` takes `initialSelectedIndex` and `onSelectionChange(index | null)`, and returns `isSelected`.
- `PolarChart` takes `actionsRef` (a ref object or a shared value), which receives `select(state, index)` and `clearSelection(state)`; the new `PolarActionsHandle` and `PolarActionsRef` types describe it. Called with a state that is not one of the chart's `chartPressState`, or with an index that is not a data index, they do nothing and warn once in development.
- `chartPressConfig.tap: true` selects a slice with a quick tap. A tap hits the slice as drawn: the donut hole, pad gaps, rounded-off corners and the outside miss and clear the selection, as does a tap on the selected slice. The press itself still follows the angle. Off by default.
- `chartPressConfig.selectOnRelease` and `chartPressConfig.hover` work as on `CartesianChart`. `selectOnRelease` is off by default; `hover` is on by default on the web when the primary pointer can hover. Hover hits the slice as drawn, as a tap does: in the hole, a pad gap or outside the pie it leaves the slice, `isActive` turns false and the state shows its selection, if any.

`actionsRef` methods called from JS run on the UI thread, so press state values read right after the call are not yet updated. What the new `isSelected` field changes for a press state built by hand is under the major changes.

With `transformState` and pinch enabled, a second finger that lands before the press activates now fails the press so the pinch can start, as on `CartesianChart`.

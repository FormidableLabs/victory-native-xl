---
"victory-native": minor
---

Add `selectAt(state, x, y)` to the `CartesianChart` actions (`ref.actions` and `actionsRef`). It selects what a press finds at a canvas point, on one of the chart's press states, and writes the hit into any other press state without selecting. `handleTouch` is deprecated: it does the same as `selectAt` and warns once in development.

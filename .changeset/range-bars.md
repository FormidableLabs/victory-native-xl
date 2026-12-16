---
"victory-native": minor
---

Add `lowerPoints?: PointsArray` to `Bar` and `HorizontalBar` for range (floating) bars (#529). Pass a second `points` series, such as `points.low`: each bar spans from its `lowerPoints` value to its `points` value, in either order, with the rounded corners at the `points` end. A null on either side draws no bar and no label, `baseline` is ignored while `lowerPoints` is set, and a length mismatch logs a development warning each time the counts change. Label formatters receive the lower value as `context.lowerValue`, and labels measure from the bar itself: on a vertical bar, `top` sits at its `points` end, `bottom` at its lower pixel edge and `left`/`right` at its middle; on a horizontal bar, `left` and `right` sit at its two ends and `top`/`bottom` at its middle. Bar groups do not take `lowerPoints`.

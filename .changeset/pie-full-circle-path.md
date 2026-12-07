---
"victory-native": patch
---

A pie or donut with a single value now draws its full circle at any `startAngle`. Before, at many start angles off the axes, a lone value drew only the hole of a donut (either direction) or nothing at all for a counterclockwise pie. A slice that sweeps within a hair of 360° without being a full circle (for example one value next to a tiny one) no longer disappears at some start angles either.

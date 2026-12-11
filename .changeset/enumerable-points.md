---
"victory-native": patch
---

Make the `points` render argument enumerable like a plain object: `Object.keys(points)`, `Object.entries`, spread, and `in` now list the chart's `yKeys`. `toString`, `hasOwnProperty` and `valueOf` work as on a plain object. Each series is still built on first access.

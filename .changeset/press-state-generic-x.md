---
"victory-native": major
---

`useChartPressState` widens a single literal `x` in the state it returns, for example `x: 0` from an init written `as const`, to `number` or `string`, so the chart accepts the state. A union of literals, a branded type and a template literal are kept. The new `ChartPressX` type names the widened x. `ChartPressState<I>` does not widen, so generic code reads and writes `I["x"]` values with no cast. Two ways to name the state's type no longer compile: `ChartPressState<typeof INIT>` for an init written `as const` (use `typeof state`), and `ChartPressState<{ x: X; … }>` in a function generic over the x type `X` (write `ChartPressState<{ x: ChartPressX<X>; … }>`).

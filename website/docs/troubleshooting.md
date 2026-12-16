# Troubleshooting

Common problems and their fixes. If yours is not here, open an issue with the versions of `victory-native`, React Native, `react-native-skia`, Reanimated, Worklets and Gesture Handler, and a small repro.

## The chart is blank

A chart without `explicitSize` fills its parent (`flex: 1`) and draws once it knows its size. If the parent gives it no width or height, it draws nothing.

- A parent with `alignItems: "center"` (or `"flex-start"`, `"flex-end"`) shrinks its children to their content width. A chart has no content width, so it gets 0. Give the chart's parent a width, remove `alignItems`, or pass `explicitSize={{ width, height }}` to the chart.
- A parent with no height, such as a `ScrollView` child, gives the chart 0 height. Give the parent a height.

## "react-native-reanimated is not installed"

This error comes from `react-native-skia` when Reanimated cannot load. With Reanimated 4, the usual cause is a missing or mismatched `react-native-worklets`. Install both and rebuild the native app (#631):

```sh
npx expo install react-native-worklets react-native-reanimated
```

In a bare React Native app, install versions that match your Reanimated version, then rebuild. A Metro reload is not enough after you add a native package.

## Peer versions

`victory-native` needs these peers. Install versions inside these ranges:

| Package                        | Range             |
| ------------------------------ | ----------------- |
| `react`                        | `>=19.0`          |
| `react-native`                 | `>=0.86`          |
| `react-native-skia`            | `>=2.15.5 <3.0.0` |
| `react-native-reanimated`      | `>=4.5.0 <5.0.0`  |
| `react-native-worklets`        | `>=0.10.0`        |
| `react-native-gesture-handler` | `>=2.32.0 <4.0.0` |

The Skia package is `react-native-skia`, not `@shopify/react-native-skia`. See [Skia package migration](./skia-package-migration.md).

## `VictoryChart` or `VictoryLine` is not exported

`VictoryChart`, `VictoryAxis`, `VictoryLine` and the other `Victory*` components are the API of the older Victory Native. Victory Native XL uses `CartesianChart`, `PolarChart` and marks such as `Line`, `Bar` and `Pie.Chart`. See [Getting started](./getting-started.mdx).

## The axes have no labels at first

Built-in axis labels draw only when the axis has a font. `useFont` from `react-native-skia` returns `null` until the font file loads, so the labels appear a moment after the chart, and the plot area moves to make room for them. To avoid the jump, render the chart only when the font is loaded:

```tsx
const font = useFont(inter, 12);
if (!font) return null;
```

## The first and last bars are cut off

By default the first and last x values sit on the edges of the plot area, so half of the first and last bars is outside it. Do one of these:

- Set `categoryLayout="band"` on `CartesianChart`. Each x value then gets a whole band, and the edge bars fit. See [Band layout](./cartesian/cartesian-chart.md#band-layout).
- Add `domainPadding={{ left: n, right: n }}`, where `n` is at least half the bar width, in pixels.

## Y axis labels are cut off when I zoom

The y label column keeps the width it has when the chart lays out. Zoomed-in ticks can need more digits, and a label wider than the column is cut. Give the labels a fixed precision or a fixed `labelWidth`. See [Axis labels under zoom](./pan-zoom.mdx#axis-labels-under-zoom).

## The press value resets when data changes

From v45, a press state returns to its initial values when the data content changes and no finger holds the press. A new array with the same values does not reset it, and a press state that holds a selection keeps it. See [Press values reset](./migrating-to-v45.md#press-values-reset-to-their-initial-values-when-data-changes) in the migration guide.

## The chart is slow when its parent re-renders

The chart compares axis, frame, `yKeys`, `padding`, `domainPadding`, `domain`, `viewport` and `transformConfig` props by value, but it compares functions, fonts and `data` by identity. To change a prop compared by value, pass a new object: the chart does not see an object changed in place. An inline callback, such as `formatXLabel` written in the JSX, or an inline `data` array runs the chart's data transform again on every render. Define them outside the component, or wrap them in `useCallback` or `useMemo`. See [Axis label and tick notes](./cartesian/cartesian-chart.md#axis-label-and-tick-notes).

## A security audit reports `d3-color`

`victory-native` does not depend on `d3-color` directly. Its d3 dependencies accept `d3-color` 1 to 3, and a fresh install gets 3.1.0 or later, which has the fix. If an audit still finds an older copy, find the package that holds it:

```sh
npm ls d3-color
```

With Yarn, use `yarn why d3-color`. To force the fixed version, add `"d3-color": "^3.1.0"` to `overrides` (npm), `resolutions` (Yarn) or `pnpm.overrides` (pnpm) in your `package.json` (#588).

## Jest cannot parse `victory-native` or d3

See [Testing](./testing.md).

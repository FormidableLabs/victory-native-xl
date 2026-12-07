import lineBasic from "@site/examples/line/LineBasic.tsx?live";
import lineCurveTypes from "@site/examples/line/LineCurveTypes.tsx?live";
import lineMissingData from "@site/examples/line/LineMissingData.tsx?live";

# `Line` (Component)

The `Line` component takes a `PointsArray` prop, as well as some options for styling/animating, and returns a Skia `Path` element to draw the line chart.

## Example

<LiveExample example={lineBasic} gallery="weather/hourly-forecast" />

## Props

### `points`

A `PointsArray` array that comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above.

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `curveType`

[A `CurveType` value](./use-line-path.md#options) that indicates the type of curve to draw (e.g. `linear` or `natural`). Defaults to `linear`.

<LiveExample example={lineCurveTypes} hint="Pick a curve type." />

### `connectMissingData`

[The `connectMissingData: boolean` value](./use-line-path.md#options) that indicates whether missing data should be interpolated for the resulting `Path`. Defaults to `false`. If set to `true`, the output will be a single, connected line chart path (even if there are missing data values). If set to `false`, if there are missing data values, the path will consist of multiple disconnected "parts". A missing value is a `null` or `undefined` y value.

<LiveExample
  example={lineMissingData}
  hint="Switch connectMissingData to bridge the missing hours."
/>

### `children`

A `children` pass-thru that will be rendered inside of the Skia `Path` element, useful if you'd like to make e.g. a gradient path.

### Paint properties

The `Line` component will also pass the following [painting props](https://wcandillon.github.io/react-native-skia/v2/docs/paint/overview) down to the underlying `Path` component:

- `color`
- `strokeWidth`
- `strokeJoin`
- `strokeCap`
- `blendMode`
- `strokeMiter`
- `opacity`
- `antiAlias`
- `start` and `end`: trim the drawn line to a fraction of its length, from `0` to `1`

**Gallery examples:** [Hourly forecast](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/hourly-forecast.tsx), [Price ticker](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/live/price-ticker.tsx), [Line draw-on](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/line-draw-on.tsx). See the [Gallery](../../gallery.md) for more.

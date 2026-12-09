import areaRangeBasic from "@site/examples/area/AreaRangeBasic.tsx?live";
import areaRangeErrorBand from "@site/examples/area/AreaRangeErrorBand.tsx?live";

# `AreaRange` (Component)

The `AreaRange` component takes either two `PointsArray` props for the upper and lower bounds (`upperPoints` and `lowerPoints`), or one `points` array with both bounds (`y` and `y0`), as well as options for styling/animating, and returns a Skia `Path` element to draw a shaded area between two bounds. This is commonly used for visualizing error bars, confidence intervals, or data ranges around a central line.

## Example

<LiveExample example={areaRangeBasic} gallery="weather/temperature-year" />

## Props

### `points`

An `AreaRangePointsArray` array that extends the standard `PointsArray` type but uses:

- `y` to represent the upper bound
- `y0` to represent the lower bound

Both are in _canvas coordinates_: build them from a `PointsArray` with the `yScale` render argument, for example to draw a band of plus or minus a margin around one series. The chart computes its y domain from `yKeys` only, so set `domain.y` if the band reaches past the data.

> Used as an alternative to `upperPoints` and `lowerPoints`

<LiveExample example={areaRangeErrorBand} />

### `upperPoints`

A `PointsArray` array that comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, for the upper bound.

> It is used with `lowerPoints` as an alternative to `points`

### `lowerPoints`

A `PointsArray` array that comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, for the lower bound.

Each edge keeps its own x values, so the two arrays can have different x values and lengths. They are paired by index to find gaps: where either array has no value, the band breaks. When one array is longer, its extra points join the last band. If the shorter array ends in a gap, the extra points have only one edge and draw nothing.

> It is used with `upperPoints` as an alternative to `points`

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `curveType`

[A `CurveType` value](./use-area-path.md#options) that indicates the type of curve to draw (e.g. `linear` or `natural`). Defaults to `linear`.

### `connectMissingData`

[The `connectMissingData: boolean` value](./use-area-path.md#options) that indicates whether missing data should be interpolated for the resulting `Path`. If set to `true`, the output will be a single, connected area (even if there are missing data values). If set to `false`, if there is missing data values – the path will consist of multiple disconnected "parts". With `upperPoints` and `lowerPoints`, each edge bridges only its own missing values.

### `children`

A `children` pass-thru that will be rendered inside of the Skia `Path` element, useful if you'd like to make e.g. a gradient path.

### Paint properties

The `AreaRange` component will also pass the following [painting props](https://wcandillon.github.io/react-native-skia/v2/docs/paint/overview) down to the underlying `Path` component:

- `color`
- `blendMode`
- `opacity`
- `antiAlias`

**Gallery examples:** [Heart rate today](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/heart-rate-day.tsx), [Temperature this year](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/weather/temperature-year.tsx). See the [Gallery](../../gallery.md) for more.

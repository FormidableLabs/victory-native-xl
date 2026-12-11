import areaBasic from "@site/examples/area/AreaBasic.tsx?live";
import areaBaseline from "@site/examples/area/AreaBaseline.tsx?live";
import areaMissingData from "@site/examples/area/AreaMissingData.tsx?live";
import areaGradient from "@site/examples/area/AreaGradient.tsx?live";

# `Area` (Component)

The `Area` component takes a `PointsArray` prop, a value for the "bottom" of the area, and some options for styling/animating, and returns a Skia `Path` element to draw the area chart.

:::tip
For visualizing ranges or error bounds around a line, check out the [`AreaRange`](./area-range.md) component.
:::

## Example

<LiveExample example={areaBasic} gallery="live/price-ticker" />

## Props

### `points`

A `PointsArray` array that comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above.

### `y0`

A `number` that indicates where the "bottom" of the area path should run. This number should be in _canvas coordinates_.

To fill toward zero, so that negative values fill downward from the zero line instead of up from the plot bottom, pass the zero line's position:

```tsx
<CartesianChart data={DATA} xKey="x" yKeys={["y"]}>
  {({ points, yScale }) => (
    <Area points={points.y} y0={yScale(0)} color="red" />
  )}
</CartesianChart>
```

Any other value works the same way: `y0={yScale(100)}` fills toward 100. Keep the value inside the y domain, or the fill runs past the plot. Bars take the same idea in data units with [`baseline`](../bar/bar.md#baseline).

<LiveExample example={areaBaseline} hint="Switch y0 between the plot bottom and the zero line." />

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `curveType`

[A `CurveType` value](./use-area-path.md#options) that indicates the type of curve to draw (e.g. `linear` or `natural`). Defaults to `linear`.

### `connectMissingData`

[The `connectMissingData: boolean` value](./use-area-path.md#options) that indicates whether missing data should be interpolated for the resulting `Path`. Defaults to `false`. If set to `true`, the output will be a single, connected area chart path (even if there are missing data values). If set to `false`, if there are missing data values, the path will consist of multiple disconnected "parts". A missing value is a `null` or `undefined` y value.

<LiveExample
  example={areaMissingData}
  hint="Switch connectMissingData to bridge the missing days."
/>

### `children`

A `children` pass-thru that will be rendered inside of the Skia `Path` element, useful if you'd like to make e.g. a gradient path.

<LiveExample example={areaGradient} gallery="animation/shader" />

### Paint properties

The `Area` component will also pass the following [painting props](https://wcandillon.github.io/react-native-skia/v2/docs/paint/overview) down to the underlying `Path` component:

- `color`
- `blendMode`
- `opacity`
- `antiAlias`

**Gallery examples:** [Today](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/today.tsx), [Portfolio](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/finance/portfolio.tsx), [Shader fill](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/shader.tsx). See the [Gallery](../../gallery.md) for more.

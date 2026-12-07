import scatterBasic from "@site/examples/scatter/ScatterBasic.tsx?live";
import scatterRadius from "@site/examples/scatter/ScatterRadius.tsx?live";
import scatterShapes from "@site/examples/scatter/ScatterShapes.tsx?live";

# `Scatter` (Component)

The `Scatter` component takes a `PointsArray` prop, as well as some options for styling/animating, and returns a Skia `Path` element to draw the scatter plot.

## Example

<LiveExample example={scatterBasic} gallery="health/workouts" />

## Taps

`Scatter` points work with every one of the [hit modes](../chart-gestures.mdx#hit-modes). With `hitMode: "nearest"` a press, hover or tap finds the nearest point of any y key by distance on screen, and `yIndex` is its series. With `tap.target` `"lane"` or `"mark"` each point is a tap target, hit as a circle of its `radius` for every `shape`; under `transformConfig.geometry: "fixed"` that radius stays in screen px. `yIndex` follows `hitMode`: in `"category"` it is the stacked rule, not the point's series; use `hitMode: "nearest"` to read the series.

## Props

### `points`

A `PointsArray` array that comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above.

### `radius`

An optional `number` value or `(pt: PointsArray[number]) => number` function representing the radius of the individual scatter elements (e.g. radius of the circle, half the width of the square, the outer radius of the star). Defaults to `10`.

Pass a `number` to use the same radius for all of the scatter points. If you'd like to use a dynamic radius per-point, you can pass a function that allows you to determine radius on a point-by-point basis. The function receives the point (`x`, `xValue`, `y`, `yValue`); for a value that is not on an axis, look it up by `xValue`, as in the bubble chart below.

The following snippet shows how to make the points' radius be based on the value of the point. The smallest-value point will have a radius of 5, and the largest-value point will have a radius of 20.

```tsx
import { interpolate } from "react-native-reanimated";
// ...

<CartesianChart data={data} xKey="x" yKeys={["y"]}>
  {({ points }) => {
    // 👇 compute min/max values
    const min = Math.min(...points.y.map((p) => p.yValue));
    const max = Math.max(...points.y.map((p) => p.yValue));

    return (
      <>
        <Scatter
          points={points.y}
          // 👇 and interpolate from 5 to 20 for radius size.
          radius={(pt) => interpolate(pt.yValue, [min, max], [5, 20])}
        />
      </>
    );
  }}
</CartesianChart>;
```

<LiveExample example={scatterRadius} />

### `shape`

One of the following `ScatterShape` values that determines the shape of each point to be drawn. Defaults to `"circle"`.

```ts
type ScatterShape = "circle" | "square" | "star";
```

<LiveExample example={scatterShapes} hint="Pick a shape." />

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `children`

A `children` pass-thru that will be rendered inside of the Skia `Path` element, useful if you'd like to make e.g. a gradient path.

### Paint properties

The `Scatter` component will also pass the following [painting props](https://wcandillon.github.io/react-native-skia/v2/docs/paint/overview) down to the underlying `Path` component:

- `style`: `"fill"` (the default) or `"stroke"` for outlined points
- `color`
- `blendMode`
- `opacity`
- `antiAlias`
- `start`
- `end`
- `strokeWidth`
- `stroke`
- `strokeJoin`
- `strokeCap`

**Gallery examples:** [Runs](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/workouts.tsx), [Travel times](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/travel-times.tsx). See the [Gallery](../../gallery.md) for more.

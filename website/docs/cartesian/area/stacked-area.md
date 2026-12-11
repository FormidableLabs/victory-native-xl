import stackedAreaBasic from "@site/examples/area/StackedAreaBasic.tsx?live";
import stackedAreaHighlight from "@site/examples/area/StackedAreaHighlight.tsx?live";

# `StackedArea` (Component)

The `StackedArea` component takes an **array of `Points[]`** as `points`, a `y0` point, a `colors` array, an `areaOptions` render prop to customize each layer, and some options for styling/animating, and returns one Skia `Path` element per layer to draw the stacked area chart.

:::tip

The [example app](https://github.com/FormidableLabs/victory-native-xl/tree/main/example) inside this repo has a lot of examples of how to use the `StackedArea` chart and its associated components and props!

:::

## Example

<LiveExample example={stackedAreaBasic} gallery="city/energy-mix" />

## Props

### `points`

An array of `PointsArrays` that comes from the fields of the `points` object, as illustrated in the example above. You need to specify each key; you can't just do `points={[...points]}`.

The first array is the bottom layer. Each layer sits on the layers below it: give each key its own value, not a running total. The chart adds the values, so the top of a layer is at the sum of its value and the values below it, on any y scale (for example a log or square-root axis). A missing value adds nothing at its index and breaks only its own layer, unless [`connectMissingData`](#connectmissingdata) bridges it.

When any point is one you build yourself in canvas coordinates, instead of taking it from `points`, the whole stack adds canvas heights above `y0`. That is right on a linear y scale only.

The chart computes its y domain from each key on its own, not from the stacked total. Set `domain.y` on `CartesianChart` so that it holds the total, as in the example above.

### `y0`

A `number` that indicates where the "bottom" of the area path should run. This number should be in _canvas coordinates_.

The bottom layer starts at `y0`, so pass the canvas y of the value `0`: `chartBounds.bottom` when the y domain starts at 0, as in the example above, or `yScale(0)`. A log y axis cannot place 0: pass `chartBounds.bottom`.

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and will animate the path when the points change.

### `colors`

The `colors` prop takes an array of `Color` values to use for the layers. The order of the colors should match the order of the `points` prop. Defaults to `["red", "orange", "yellow", "green", "blue", "purple"]`.

### `curveType`

[A `CurveType` value](./use-area-path.md#options) that indicates the type of curve to draw (e.g. `linear` or `natural`). Defaults to `linear`.

### `connectMissingData`

A `boolean` that bridges missing values. Defaults to `false`. A missing value is a `null` or `undefined` y value.

- `false`: a missing value breaks its own layer into separate parts and adds no height at its index.
- `true`: a missing value between two present values of its layer takes the value on the straight line between them, so the layer is one connected area. The bridged value adds its height to the stack, so the layers above sit on it and do not dip. A layer's leading and trailing missing values stay open.

Each bridged value is a point of the layer, so each layer above has a height to sit on at that index. An `Area` with `connectMissingData` skips the missing values instead. So with a `curveType` other than `linear`, a one-layer `StackedArea` and an `Area` can draw different shapes across a gap: most curves pass through the bridged value, and a step curve adds a step at it.

### `areaOptions`

The `areaOptions` prop is a render function with a signature like this:

```tsx
type CustomizablePathProps = Partial<
  Pick<PathProps, "color" | "blendMode" | "opacity" | "antiAlias">
>;
areaOptions?: ({
    rowIndex,
    lowestY,
    highestY,
  }: {
    rowIndex: number; // the index of the layer, 0 for the bottom layer
    lowestY: number; // the largest canvas y of the layer's bottom edge
    highestY: number; // the largest canvas y of the layer's top edge
  }) => CustomizablePathProps & {
    children?: React.ReactNode;
  };
```

This prop allows you to customize each individual layer in the stacked area chart. You can use this to customize the `children` of each area as well, allowing for things like `LinearGradients`, etc. `StackedArea` itself takes no `children`. A `color` it returns replaces the layer's color from `colors`.

`lowestY` and `highestY` are in _canvas coordinates_, where y grows downward: `lowestY` is the lowest point of the layer's bottom edge on screen, and `highestY` is the lowest point of its top edge, not the highest.

<LiveExample example={stackedAreaHighlight} hint="Pick a source to highlight its layer." />

**Gallery examples:** [Energy mix](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/energy-mix.tsx). See the [Gallery](../../gallery.md) for more.

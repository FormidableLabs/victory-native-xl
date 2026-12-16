import stackedAreaPathsOutline from "@site/examples/area/StackedAreaPathsOutline.tsx?live";

# `useStackedAreaPaths`

The `useStackedAreaPaths` hook takes an **array of `Points[]`** as `pointsArray`, a `y0` point, a `colors` array, a `curveType`, a `connectMissingData` flag, and an `areaOptions` render prop to customize each layer, and returns an array of `StackedAreaPath`, one per layer. `StackedArea` draws these paths; use the hook to draw them yourself.

## Example

The hook gives you each layer's path, so you can draw it any way Skia allows. Here each layer's path is drawn twice: a light fill and an outline in the layer's color.

<LiveExample example={stackedAreaPathsOutline} />

## Arguments

`useStackedAreaPaths` has a function signature as follows:

```ts
type UseStackedAreaPathsArgs = {
  pointsArray: PointsArray[];
  colors: Color[];
  y0: number;
  curveType?: CurveType;
  connectMissingData?: boolean;
  areaOptions?: ({
    rowIndex,
    lowestY,
    highestY,
  }: {
    rowIndex: number;
    lowestY: number;
    highestY: number;
  }) => CustomizablePathProps & {
    children?: React.ReactNode;
  };
};
```

### `points`

The `pointsArray` argument: an array of `PointsArrays` that comes from the fields of the `points` object, as illustrated in the example above. You need to specify each key; you can't just do `pointsArray: [...points]`. The first array is the bottom layer, and each layer sits on the layers below it, as for [`StackedArea`](./stacked-area.md#points). The hook builds the paths from the arrays it gets, so slices or copies you make while rendering draw the current data. To keep the paths over renders that do not change the data, pass the same array each time, for example from `useMemo`.

### `y0`

A `number` that indicates where the "bottom" of the area path should run. This number should be in _canvas coordinates_. The bottom layer starts at `y0`, so pass the canvas y of the value `0` (`chartBounds.bottom` on a log y axis, which cannot place 0). Chart points stack by value. When any point is one you build in canvas coordinates, the whole stack adds heights above `y0`, as for [`StackedArea`](./stacked-area.md#points).

### `curveType`

[A `CurveType` value](./use-area-path.md#options) that indicates the type of curve to draw (e.g. `linear` or `natural`). Defaults to `linear`.

### `connectMissingData`

A `boolean` that bridges a missing value between two present values of its layer, on the straight line between them. The layers above sit on the bridged height. Defaults to `false`. See [`StackedArea`](./stacked-area.md#connectmissingdata).

### `colors`

The `colors` argument is a required array of `Color` values to use for the layers. The order of the colors should match the order of `pointsArray`.

### `areaOptions`

The `areaOptions` argument is a render function with a signature like this:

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

This function allows you to customize each individual layer in the stacked area chart. You can use this to customize the `children` of each area as well, allowing for things like `LinearGradients`, etc. The options it returns are spread into the layer's `StackedAreaPath`, so a `color` it returns replaces the layer's color from `colors`. See [`StackedArea`](./stacked-area.md#areaoptions) for what `lowestY` and `highestY` mean.

## Returns

`useStackedAreaPaths` returns an array with one entry per layer, bottom layer first, with the following structure:

```ts
type StackedAreaPath = {
  path: SkPath;
  key: string;
  color?: Color;
} & CustomizablePathProps & {
    children?: React.ReactNode;
  };
```

`key` is `area-<layer index>`. Draw each `path` with a Skia `<Path />`, as in the example above.

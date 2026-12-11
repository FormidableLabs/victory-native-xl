import areaPathClip from "@site/examples/area/AreaPathClip.tsx?live";

# `useAreaPath`

The `useAreaPath` hook takes a `PointsArray` input, a value for the "bottom" of the area chart, and some options, and returns an object whose `path` is a Skia `SkPath` for that area.

## Example

The hook gives you the path itself, so you can use it for more than a fill. Here the area between the line and zero is a clip: a green rectangle shows through above zero and a red one below.

<LiveExample example={areaPathClip} />

:::info
The `useAreaPath` requires the `y0` argument to know how to "close" the area. Generally, you'll want to pass it `chartBounds.bottom` from the chart's render argument, or `yScale(0)` to close the area at the zero line.
:::

## Arguments

`useAreaPath` has a function signature as follows:

```ts
useAreaPath(points: PointsArray, y0: number, options?: { curveType?: CurveType; connectMissingData?: boolean }): { path: SkPath }
```

### `points`

The `points` argument is a `PointsArray` array used to generate the area's path. Generally, this array comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above.

### `y0`

A `number` that indicates where the "bottom" of the area path should run. This number should be in _canvas coordinates_.

### `options`

The `options` argument object has the following fields:

- `curveType: CurveType`: the type of curve to use for the path. The curves are those of `d3-shape`, except that `monotoneX` keeps a point equal to the one before it, so a path of n points has the commands of one with n distinct points and animates smoothly. A repeated point is a zero-length segment; a repeat of the first point splits the first segment, and a straight segment can be a cubic. The options are:
  - `linear` (default)
  - `natural`
  - `basis`
  - `bumpX`
  - `bumpY`
  - `cardinal`
  - `cardinal50`
  - `catmullRom`
  - `catmullRom0`
  - `catmullRom100`
  - `monotoneX`
  - `step`
  - `stepAfter`
  - `stepBefore`
- `connectMissingData: boolean`: whether or not to interpolate missing data for this path (default is `false`). If set to `true`, the output will be a single, connected path (even if there are missing data values). If set to `false`, each run of points between missing values is a separate closed area.

## Returns

### `path`

The `SkPath` path object to be used as the `path` argument of a Skia `<Path />` element.

## Building the path on the UI thread

`useAreaPath` builds its path on the JS thread, when the component renders. The function it uses, `buildAreaPath`, is exported too. It is a [worklet](https://docs.swmansion.com/react-native-worklets/docs/fundamentals/glossary#worklet), so it can also run on the UI thread, where a path can follow shared values without waiting for the JS thread:

```tsx
import { Path } from "react-native-skia";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { buildAreaPath, type PathPoint } from "victory-native";

function LiveArea({
  points,
  y0,
}: {
  points: SharedValue<PathPoint[]>;
  y0: number;
}) {
  // 👇 runs on the UI thread every time `points` changes.
  const path = useDerivedValue(() =>
    buildAreaPath(points.value, y0, { curveType: "monotoneX" }),
  );
  return <Path path={path} style="fill" color="red" />;
}
```

```ts
buildAreaPath(points: PathPoint[], y0: number, options?: { curveType?: CurveType; connectMissingData?: boolean }): SkPath
```

A `PathPoint` is an `{ x: number; y: number | null | undefined }` object in _canvas coordinates_, where `y` is missing for a gap in the data. A `PointsArray` is an array of such points, and `y0` and `options` are those of `useAreaPath`.

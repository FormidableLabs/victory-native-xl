import linePathGlow from "@site/examples/line/LinePathGlow.tsx?live";

# `useLinePath`

The `useLinePath` hook takes a `PointsArray` input, as well as some options, and returns an object whose `path` is a Skia `SkPath` for that line.

## Example

The hook gives you the path itself, so you can draw it any way Skia allows. Here one path is drawn twice: a blurred glow under a sharp gradient line.

<LiveExample example={linePathGlow} />

## Arguments

`useLinePath` has a function signature as follows:

```ts
useLinePath(points: PointsArray, options?: { curveType?: CurveType; connectMissingData?: boolean }): { path: SkPath }
```

### `points`

The `points` argument is a `PointsArray` array used to generate the line's path. Generally, this array comes from a field of the `points` object exposed by the `children` render function of `CartesianChart`, as illustrated in the example above.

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
- `connectMissingData: boolean`: whether or not to interpolate missing data for this path (default is `false`). If set to `true`, the output will be a single, connected path (even if there are missing data values). If set to `false`, each run of points between missing values is a separate part of the path.

## Returns

### `path`

The `SkPath` path object to be used as the `path` argument of a Skia `<Path />` element.

## Building the path on the UI thread

`useLinePath` builds its path on the JS thread, when the component renders. The function it uses, `buildLinePath`, is exported too. It is a [worklet](https://docs.swmansion.com/react-native-worklets/docs/fundamentals/glossary#worklet), so it can also run on the UI thread, where a path can follow a shared value without waiting for the JS thread:

```tsx
import { Path } from "react-native-skia";
import { useDerivedValue, type SharedValue } from "react-native-reanimated";
import { buildLinePath, type PathPoint } from "victory-native";

function LiveLine({ points }: { points: SharedValue<PathPoint[]> }) {
  // 👇 runs on the UI thread every time `points` changes.
  const path = useDerivedValue(() =>
    buildLinePath(points.value, { curveType: "monotoneX" }),
  );
  return <Path path={path} style="stroke" strokeWidth={3} color="red" />;
}
```

```ts
buildLinePath(points: PathPoint[], options?: { curveType?: CurveType; connectMissingData?: boolean }): SkPath
```

A `PathPoint` is an `{ x: number; y: number | null | undefined }` object in _canvas coordinates_, where `y` is missing for a gap in the data. A `PointsArray` is an array of such points, and `options` are those of `useLinePath`.

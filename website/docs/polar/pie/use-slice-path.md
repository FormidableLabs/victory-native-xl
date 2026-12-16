import pieUseSlicePath from "@site/examples/pie/PieUseSlicePath.tsx?live";

# `useSlicePath`

The `useSlicePath` hook takes an object with a `PieSliceData` `slice` as input, and returns a Skia `SkPath` path object that represents the path for that pie slice.

:::info

- You wouldn't normally use this unless you were creating entirely custom slices.

:::

## Example

The example below draws each slice with its own `Path` from `useSlicePath`, moved 8 px out from the center along the slice's middle angle.

<LiveExample example={pieUseSlicePath} />

## Arguments

`useSlicePath` has a function signature as follows:

```ts
useSlicePath({ slice }: { slice: PieSliceData }): SkPath
```

### `slice`

The `slice` argument is a `PieSliceData` object used to generate the slice's path. Generally, this data comes from the render function of `Pie.Chart`, as illustrated in the example above. The path follows the slice's `innerRadius`, `padAngle` and `cornerRadius`, as `Pie.Slice` draws it. The hook builds a new path only when it gets a new `slice` object.

## Returns

### `path`

The `SkPath` path object to be used as the `path` argument of a Skia `<Path />` element.

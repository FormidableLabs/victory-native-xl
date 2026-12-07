import pieUseSliceAngularInsetPath from "@site/examples/pie/PieUseSliceAngularInsetPath.tsx?live";

# `useSliceAngularInsetPath`

The `useSliceAngularInsetPath` hook takes `PieSliceData` and angular inset styling as input, and returns an array of Skia `[SkPath, SkPaint]` objects that represent the path and paint for that pie slice.

:::info

- You wouldn't normally use this unless you were creating entirely custom angular insets.

:::

## Example

The example below draws dashed lines along the slice edges of a donut, with a `DashPathEffect` on the path from `useSliceAngularInsetPath`.

<LiveExample example={pieUseSliceAngularInsetPath} />

## Arguments

`useSliceAngularInsetPath` has a function signature as follows:

```ts
useSliceAngularInsetPath({
  slice: PieSliceData,
  angularInset: PieSliceAngularInsetData,
}): readonly [SkPath, SkPaint]
```

### `slice`

The `slice` argument is a `PieSliceData` object used to generate the slice's path. Generally, this data comes from the render function of `Pie.Chart`, as illustrated in the example above.

### `angularInset`

An object `{ angularStrokeWidth: number; angularStrokeColor: Color }`. Only the returned paint uses it; the path depends on `slice` alone.

The hook rebuilds the path and paint when `slice` or `angularInset` is a new object. Define `angularInset` outside the component, as in the example, or memoize it.

## Returns

### [SkPath, SkPaint]

The `SkPath` object to be used as the `path` argument of a Skia `<Path />` element. The `SkPaint` object can be used as the `paint` argument of a Skia `<Path />` element.

For consistent rendering across native and web, prefer styling the path with explicit `style`, `color`, and `strokeWidth` props as shown above. The `SkPaint` tuple item remains available for backward compatibility.

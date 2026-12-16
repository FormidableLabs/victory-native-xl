import pieSliceGradient from "@site/examples/pie/PieSliceGradient.tsx?live";
import pieSliceAnimate from "@site/examples/pie/PieSliceAnimate.tsx?live";
import pieLabels from "@site/examples/pie/PieLabels.tsx?live";
import pieLabelsOutside from "@site/examples/pie/PieLabelsOutside.tsx?live";

# Pie.Slice (Component)

The `Pie.Slice` component is a child component of the `Pie.Chart` component and is responsible for rendering the individual slice of a `Pie` or `Donut` chart. By default the `Pie.Slice` component will render a simple slice of the pie, but you can customize the rendering of each slice by providing children to the `Pie.Chart` component.

:::tip

The [example app](https://github.com/FormidableLabs/victory-native-xl/tree/main/example) inside this repo has a lot of examples of how to use the `Pie.Chart` and its associated components!

:::

## Example

The example below shows how to use `Pie.Slice` to render `LinearGradient` slices. The gradient is a child of `Pie.Slice`, so it fills the slice's path.

<LiveExample example={pieSliceGradient} />

## Props

`Pie.Slice` also takes Skia `Path` props other than `path` and `color`, for example `opacity`, `blendMode`, or `style="stroke"` with `strokeWidth`.

### `slice`

`Pie.Slice` has no `slice` prop: it draws the slice of the `Pie.Chart` render function it is in. That render function's `slice` argument is a `PieSliceData` object, the transformed data for each slice of the pie, with the following fields:

```ts
type PieSliceData = {
  center: SkPoint;
  color: Color;
  endAngle: number;
  /** The slice's datum's index in `data`; set on every `Pie.Chart` slice. */
  index?: number;
  innerRadius: number;
  /** Requested corner radius (px), set by `Pie.Chart` `cornerRadius`. */
  cornerRadius?: number;
  label: string;
  /** Degrees of pad this slice gives up, set by `Pie.Chart` `padAngle`. */
  padAngle?: number;
  radius: number;
  sliceIsEntireCircle: boolean;
  startAngle: number;
  sweepAngle: number;
  value: number;
};
```

In the render function, `slice.index` is always a number. It is optional on `PieSliceData` because a slice you build by hand for `useSlicePath` may have none.

:::info
Generally, you would not need to use the `slice` object directly, but it is available to you if you need to do something custom with each slice. The [example](#example) above uses it to aim each slice's `LinearGradient`. Angles are in degrees, with `0` at 3 o'clock, increasing clockwise.
:::

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) (`timing`, `spring` or `decay`) and animates the slice when the data changes.

The slice's geometry animates, not its path: its angles, radii, `padAngle` and `cornerRadius` move from where they are to their new values, and the path is rebuilt every frame on the UI thread. So a slice turns and grows smoothly instead of jumping halfway through.

- Slices are matched by their index in the data.
- If the data changes while an animation is running, the new animation starts from the frame on screen.
- A slice whose index is new (data got longer) grows in from zero width at the end of the previous sweep, while the slices before it make room, so slices never overlap or leave a hole during the animation. Slices on the chart's first render draw in place, without an entrance animation. If the first render has no data, the slices grow in from `startAngle` when the data arrives.
- A removed slice disappears at once.
- `Pie.Label` positions are not animated: labels jump to their new positions.

```tsx
<Pie.Chart innerRadius="50%">
  {() => <Pie.Slice animate={{ type: "timing", duration: 500 }} />}
</Pie.Chart>
```

<LiveExample
  example={pieSliceAnimate}
  hint="Pick a quarter. Q3 adds a fourth region."
  gallery="animation/slices-sweep"
/>

### `label`

The `label` prop takes the props of [`Pie.Label`](#pie-slice-labels) (`font`, `radiusOffset`, `color`, `text` and `children`) and draws the slice's label with them. It is a shorter way to write a `Pie.Label` child. A `Pie.Label` child replaces it.

```tsx
<Pie.Chart>{() => <Pie.Slice label={{ font, color: "white" }} />}</Pie.Chart>
```

### `children`

You can optionally provide children in order to add things like a `Pie.Label`, or a shader such as `LinearGradient` that fills the slice, amongst other things.

### Pie Slice Labels

The `<Pie.Slice />` accepts a `<Pie.Label />` child element that allows for slice label customization.

The `<Pie.Label />` accepts render props, and a custom render function.

`font?: SkFont | null` - The font of the label text. Without a `font`, and without `children`, no label is drawn.

`radiusOffset?: number` - Where the label sits between the center and the slice's outer edge, as a fraction of the outer radius. The default is `0.5`. In a donut, pick a value between the hole's fraction and `1`, for example `0.75` with `innerRadius="50%"`. A value above `1` puts the label outside the slice.

`color?: Color` - The label's color. The default is `"white"`.

`text?: string` - Specify the text to use for the label. Defaults to `slice.label`.

`children?: (position: PieLabelRenderArgs) => ReactNode` - Render function to allow custom slice labels. `position` is `{ x, y, midAngle }`: the point at `radiusOffset` on the slice's middle angle, and that angle in degrees. With `children`, `Pie.Label` draws only what the function returns.

Without `children`, the text is centered horizontally on that point, with its baseline at the point.

```tsx
...
<>
  <Pie.Slice>
    {/* 👇 configure slice label with render props */}
    <Pie.Label font={font} color={"white"} />
    <LinearGradient
      start={vec(startX, startY)}
      end={vec(endX, endY)}
      colors={[slice.color, `${slice.color}50`]}
      positions={[0, 1]}
    />
  </Pie.Slice>
</>
...
```

<LiveExample example={pieLabels} />

```tsx
...
<>
  <Pie.Slice>
    {/* 👇 configure custom slice label with render function */}
    <Pie.Label font={font} radiusOffset={0.5}>
      {(position) => <CustomSliceLabel font={font} position={position} />}
    </Pie.Label>
    <LinearGradient
      start={vec(startX, startY)}
      end={vec(endX, endY)}
      colors={[slice.color, `${slice.color}50`]}
      positions={[0, 1]}
    />
  </Pie.Slice>
</>
...
```

<LiveExample example={pieLabelsOutside} />

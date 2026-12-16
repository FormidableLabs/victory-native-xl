import pieBasic from "@site/examples/pie/PieBasic.tsx?live";
import pieInnerRadius from "@site/examples/pie/PieInnerRadius.tsx?live";
import pieStartAngle from "@site/examples/pie/PieStartAngle.tsx?live";
import piePadAngle from "@site/examples/pie/PiePadAngle.tsx?live";
import pieCornerRadius from "@site/examples/pie/PieCornerRadius.tsx?live";
import pieCustomChildren from "@site/examples/pie/PieCustomChildren.tsx?live";
import pieLabels from "@site/examples/pie/PieLabels.tsx?live";
import pieLabelsOutside from "@site/examples/pie/PieLabelsOutside.tsx?live";

# Pie.Chart (Component)

The `Pie.Chart` component is a child component of the `PolarChart` component and is responsible for rendering the `Pie` or `Donut` chart.

:::tip

The [example app](https://github.com/FormidableLabs/victory-native-xl/tree/main/example) inside this repo has a lot of examples of how to use the `Pie.Chart` and its associated components!

:::

## Example

The example below shows the most basic use of the `Pie.Chart`: one slice per datum, sized by `valueKey` and colored by `colorKey`.

<LiveExample example={pieBasic} gallery="health/activity-split" />

## Props

### `innerRadius`

A `number` of pixels, or a `string` percentage of the pie's radius such as `"50%"`, which turns the `Pie` chart into a `Donut` chart. It is the radius of the hole. The default is `0`, a `Pie` chart. A value at or past the radius also draws a `Pie` chart.

<LiveExample example={pieInnerRadius} hint="Pick an inner radius." />

### `circleSweepDegrees`

A `number` of degrees which defines how much of the circle the chart draws. The default is `360`, a full circle. Set a value between `0` and `360` to draw part of a circle, for example `180` for a half-circle gauge.

### `startAngle`

A `number` of degrees where the first slice starts. `0` (the default) is 3 o'clock, and angles increase clockwise, so `-90` starts at 12 o'clock. Slices follow in data order, clockwise.

<LiveExample
  example={pieStartAngle}
  hint="Pick a start angle and sweep."
  gallery="city/air-quality"
/>

### `size`

A `number` of pixels: the pie's diameter. The default is the smaller side of the canvas. The pie stays centered in the canvas, so a smaller `size` leaves room around it, for example for labels outside the slices.

### `padAngle`

A `number` of **degrees** of gap between neighbouring slices. The default is `0` (no gaps).

<LiveExample example={piePadAngle} hint="Pick a pad angle." />

Each slice gives up the pad out of its own slot, half at each end, so every gap is the same angle and its edges are radial. The drawn angles stay proportional to the values: with `n` positive slices, each slice draws `value × (sweep − n × pad) / total` degrees, where `total` is the sum of the positive values. The pad is capped at `sweep / n` (`pad = min(padAngle, sweep / n)`), so a large `padAngle` cannot turn slices inside out.

- While a pad applies, slices whose value is zero, negative or not a number take no pad and draw nothing.
- With fewer than two positive values there is no gap, so a single value still draws as a whole ring.
- On a gauge (`circleSweepDegrees` below `360`) the two ends of the sweep are inset by half a pad too, so the first and last slices start and stop half a pad inside the sweep.
- `Pie.Label` stays at the middle of each slice. `Pie.SliceAngularInset` still draws at the slot edges, which are the middles of the gaps.

```tsx
<PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
  {/* 👇 a half-circle gauge with 4° gaps */}
  <Pie.Chart
    innerRadius="60%"
    startAngle={180}
    circleSweepDegrees={180}
    padAngle={4}
  />
</PolarChart>
```

### `cornerRadius`

A `number` of **pixels** that rounds every slice corner. The default is `0` (sharp corners).

<LiveExample
  example={pieCornerRadius}
  hint="Pick a corner radius."
  gallery="health/activity-split"
/>

- Each corner is clamped to half the ring's thickness (`(radius − innerRadius) / 2`).
- On a slice narrower than a half circle, the corners also shrink so that the two corners at each radius meet at most at the slice's middle. A narrow slice stays a valid, smaller rounded shape rather than overlapping itself.
- A pie (no `innerRadius`) rounds only its outer corners. A full ring or full disc has no corners.
- Corners apply to the drawn slice, so they combine with `padAngle`.

```tsx
<PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
  {/* 👇 rounded donut slices with 3° gaps */}
  <Pie.Chart innerRadius="55%" cornerRadius={8} padAngle={3} />
</PolarChart>
```

### `children`

The `children` prop is a render function which maps through the data and whose sole argument is each individual `slice` of the pie, allowing you to customize each slice as needed. E.g. this slice will have all the data needed to render a `Pie.Slice />`.

If you do not provide any children, the `Pie.Chart` will just render a simple `Pie.Slice />` for each slice.

However, you can provide children in order to add things like `Pie.Label`, `Pie.SliceAngularInset` and `LinearGradient` shaders amongst other things to each slice, or to wholly customize your own rendering.

**See the [Render Function Fields](#render-function-fields) section for an outline of all of the available fields on the render function argument.**

The example below shows a more complex use of the `Pie.Chart`:

### Customizing Children Example

Each slice below has a gradient fill and a `Pie.Label` inside its `Pie.Slice`, and a `Pie.SliceAngularInset` that draws a line in the page color along its edges.

<LiveExample example={pieCustomChildren} />

## Render Function Fields

The `Pie.Chart` `children` render function has a single argument that is an object with the following fields.

### `slice`

An object of the form of `PieSliceData` which is the transformed data for each slice of the pie. The `slice` object has the following fields:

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

`startAngle` and `endAngle` are the slice's slot, which includes its pad: the drawn slice is `padAngle / 2` inside each end. Angles are in degrees, with `0` at 3 o'clock, increasing clockwise. `center`, `radius` and `innerRadius` are in canvas pixels.

:::info
Generally, you would not need to use the `slice` object directly, but it is available to you if you need to do something custom with each slice. The [Customizing Children Example](#customizing-children-example) uses it to aim each slice's `LinearGradient`.
:::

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

**Gallery examples:** [Activity split](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/health/activity-split.tsx), [Air quality](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/city/air-quality.tsx), [Slices sweep](https://github.com/FormidableLabs/victory-native-xl/blob/main/example/app/gallery/animation/slices-sweep.tsx). See the [Gallery](../../gallery.md) for more.

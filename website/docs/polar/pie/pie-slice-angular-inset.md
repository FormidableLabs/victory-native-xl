import pieAngularInset from "@site/examples/pie/PieAngularInset.tsx?live";

# Pie.SliceAngularInset (Component)

The `Pie.SliceAngularInset` component is a child component of the `Pie.Chart` component and is responsible for rendering the individual spaces between slices of a `Pie` or `Donut` chart.

It draws a line along both straight edges of its slice: from the center, or from the edge of a donut's hole, to the outer edge. In the background color, the lines read as gaps between slices. For gaps that show whatever is behind the chart, use `Pie.Chart`'s [`padAngle`](./pie-charts.md#padangle) instead.

:::tip

The [example app](https://github.com/FormidableLabs/victory-native-xl/tree/main/example) inside this repo has a lot of examples of how to use the `Pie.Chart` and its associated components!

:::

## Example

The example below shows how to use `Pie.SliceAngularInset` to draw a line in the gap between slices. Render it after `Pie.Slice` in the `Pie.Chart` render function, so the slice does not cover it.

<LiveExample example={pieAngularInset} hint="Pick a stroke width." />

## Props

The required `angularInset` prop is an object with the two fields below.

### angularStrokeWidth

A field of `angularInset`: the width of the line, in pixels. The line is centered on the slice's edge, so it covers half its width of each neighbouring slice. `0` draws nothing.

### angularStrokeColor

A field of `angularInset`: the color of the line.

### `animate`

The `animate` prop takes [a `PathAnimationConfig` object](../../animated-paths.md#animconfig) and animates the lines when the slice changes.

### `children`

This component is a Skia `Path` under the hood. It takes other `Path` props, except `path`, `style`, `color` and `strokeWidth`, which it sets itself. Its children are the `Path`'s children, for example a `DashPathEffect`.

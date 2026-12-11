import basicBarChart from "@site/examples/guides/BasicBarChart.tsx?live";
import basicBarChartDefaults from "@site/examples/guides/BasicBarChartDefaults.tsx?live";

# Basic Bar Chart

This guide will show you how to create this bar chart with some customization like corners and gradients using the `CartesianChart` and `Bar` components.

<LiveExample example={basicBarChart} gallery="weather/precipitation" />

1. To get started, you'll want to import the required components from **Victory Native** and **React Native**. For this guide we will assume this is being created in a `View` that represents a page or screen.

```tsx
import { Bar, CartesianChart } from "victory-native";
```

2. Create some mock data. **Victory Native** requires data to be an array of objects with properties that can map to an `x` key and a `y` key. Read more about [the data and key props](../cartesian-chart.md#data-required). In this example we want a bar graph to show the number of listens a song gets for each month. The listen counts are fixed numbers, so the chart is the same on every render.

```tsx
const data = [
  { month: 1, listenCount: 62 }, // 👈 month 1 is January
  { month: 2, listenCount: 88 },
  { month: 3, listenCount: 74 },
  { month: 4, listenCount: 95 },
  { month: 5, listenCount: 57 },
  { month: 6, listenCount: 81 },
];
```

3. Connect the data and render the bar chart with default options:

```tsx
<CartesianChart
  data={data}
  /**
   * 👇 the xKey names the property of each datum you want on the x-axis
   */
  xKey="month"
  /**
   * 👇 the yKey is an array of strings that map to the data you want
   * on the y-axis. In this case we only want the listenCount, but you could
   * add more keys to show the listen counts of several songs.
   */
  yKeys={["listenCount"]}
>
  {({ points, chartBounds }) => (
    <Bar
      chartBounds={chartBounds} // 👈 chartBounds is needed to know how to draw the bars
      points={points.listenCount} // 👈 points is an object with a property for each yKey
      color="#bf5af2" // 👈 bars are black by default
    />
  )}
</CartesianChart>
```

Once rendering, it should look like this:

  <LiveExample example={basicBarChartDefaults} />

By default, the first and last bars are cut in half by the edges of the plot. In the default point layout (`categoryLayout="point"`), the first and last x values sit on the left and right edges of the plot, and each bar is centered on its x value. To fix this, the next step gives each month a whole band with `categoryLayout="band"`. See [band layout](../cartesian-chart.md#band-layout).

You can keep the point layout and add x-axis `domainPadding` instead. Then pass a fixed `barWidth`, or `barCount` with the largest number of visible bars, and choose padding that fits that width: in point layout, `Bar` measures its width across the plot without the padding, so wide bars can overlap. A stable width also keeps the bars the same size when the number of visible bars changes at runtime.

4. Next we want whole bars at the ends and axis labels with the month names. `categoryLayout="band"` gives each month a band one step wide, with the bar in the middle. For the labels, we will need a font object from **React Native Skia**. To get a font object, we use the `useFont` hook and pass it a ttf file and a size. We will also use the `formatXLabel` option of `xAxis` to format the month number as a month name.

```tsx
//👇 Import useFont from React Native Skia
import { useFont } from "react-native-skia";
//👇 Also import a ttf file for the font you want to use.
import inter from "../fonts/inter-medium.ttf";

const MusicChart = () => {
  const font = useFont(inter, 12); //👈 Create a font object with the font file and size.

  return (
    <CartesianChart
      data={data}
      xKey="month"
      yKeys={["listenCount"]}
      // 👇 Give each bar a whole band, so the first and last bars are not cut off.
      categoryLayout="band"
      // 👇 Leave some room above the tallest bar.
      domainPadding={{ top: 30 }}
      xAxis={{
        /**
         * 👇 Pass the font object to the axis.
         * This will tell CartesianChart to render axis labels.
         */
        font,
        /**
         * 👇 We will also use the formatXLabel option to format the month number
         * from a number to a month name.
         */
        formatXLabel: (value) => {
          const date = new Date(2023, value - 1);
          return date.toLocaleString("default", { month: "short" });
        },
      }}
      yAxis={[{ font }]}
    >
      {({ points, chartBounds }) => (
        <Bar
          chartBounds={chartBounds}
          points={points.listenCount}
          color="#bf5af2"
          /**
           * 👇 We can round the top corners of our bars by passing a number
           * to the roundedCorners prop. This will round the top left and top right.
           */
          roundedCorners={{
            topLeft: 5,
            topRight: 5,
          }}
        />
      )}
    </CartesianChart>
  );
};
```

5. Finally, to add a Linear Gradient fill to our bars, we use the `LinearGradient` component we imported and pass it as a child to the `Bar` component.

```tsx
//👇 Add LinearGradient and vec to our imports React Native Skia
import { LinearGradient, useFont, vec } from "react-native-skia";
```

The `LinearGradient` component takes a `start` and `end` prop that are vectors that represent the direction of the gradient, in canvas pixels. Here it runs from the top of the plot (`chartBounds.top`) to the bottom (`chartBounds.bottom`). It also takes a `colors` prop that is an array of strings that represent the colors of the gradient. The first color in the array will be the start color and the last color in the array will be the end color. You can also add additional colors to the array to create a gradient with more than two colors. The gradient replaces the bar's `color`.

```tsx
<Bar
// same props as above
>
  {/* 👇 We add a gradient to the bars by passing a LinearGradient as a child. */}
  <LinearGradient
    start={vec(0, chartBounds.top)} // 👈 The start and end are vectors that represent the direction of the gradient.
    end={vec(0, chartBounds.bottom)}
    colors={[
      // 👈 The colors are an array of strings that represent the colors of the gradient.
      "#bf5af2",
      "#bf5af250", // 👈 The second color is the same as the first, with an alpha of 0x50 (about 31%).
    ]}
  />
</Bar>
```

6. The final result should look like this. Its Code tab has the complete code for this example, including the axis colors for light and dark mode:

  <LiveExample example={basicBarChart} />

import { View } from "react-native";
import { CartesianChart, Scatter } from "victory-native";

// Ice cream sales on ten days: temperature in °C, cones sold, and visitors.
const DAYS = [
  { temperature: 14, sales: 110, visitors: 700 },
  { temperature: 16, sales: 150, visitors: 900 },
  { temperature: 18, sales: 140, visitors: 1600 },
  { temperature: 19, sales: 210, visitors: 1200 },
  { temperature: 21, sales: 240, visitors: 2600 },
  { temperature: 23, sales: 230, visitors: 1500 },
  { temperature: 24, sales: 320, visitors: 3400 },
  { temperature: 26, sales: 300, visitors: 2100 },
  { temperature: 28, sales: 390, visitors: 4200 },
  { temperature: 30, sales: 410, visitors: 3000 },
];

// A point has its x and y values: look up the third value by x.
const VISITORS = new Map<number | string, number>(
  DAYS.map((day) => [day.temperature, day.visitors]),
);

/**
 * Ice cream sales as bubbles
 *
 * Ten days as purple bubbles, with temperature on x and cones sold on y. Bubble
 * size follows visitors. Sales and bubbles grow as the day gets warmer.
 */
export default function ScatterRadius() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DAYS}
        xKey="temperature"
        yKeys={["sales"]}
        domainPadding={32}
      >
        {({ points }) => (
          <Scatter
            points={points.sales}
            // The area of each bubble follows the number of visitors.
            radius={(point) => Math.sqrt(VISITORS.get(point.xValue) ?? 0) / 3}
            color="#bf5af2"
            opacity={0.6}
          />
        )}
      </CartesianChart>
    </View>
  );
}

import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { Candlestick, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const price = (t: number) => 100 + 8 * Math.sin(t / 4) + 3 * Math.sin(t * 1.7);

// 24 trading days: each day opens where the day before closed.
const DATA = Array.from({ length: 24 }, (_, index) => {
  const open = price(index);
  const close = price(index + 1);
  return {
    day: index + 1,
    open,
    close,
    high: Math.max(open, close) + 1 + 2 * Math.abs(Math.sin(index * 2.3)),
    low: Math.min(open, close) - 1 - 2 * Math.abs(Math.cos(index * 1.9)),
  };
});

/**
 * Daily stock price as candlesticks
 *
 * Open, high, low and close prices for 24 trading days as candlesticks. Green
 * candles close higher than they open. Red candles close lower.
 */
export default function CandlestickBasic() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["open", "high", "low", "close"]}
        categoryLayout="band"
        xAxis={axis}
        yAxis={[{ ...axis, formatYLabel: (value) => `$${value}` }]}
      >
        {({ points, chartBounds }) => (
          <Candlestick
            openPoints={points.open}
            highPoints={points.high}
            lowPoints={points.low}
            closePoints={points.close}
            chartBounds={chartBounds}
            candleColors={{ positive: "#24a148", negative: "#ff453a" }}
          />
        )}
      </CartesianChart>
    </View>
  );
}

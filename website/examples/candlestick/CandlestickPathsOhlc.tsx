import { View } from "react-native";
import { Path, Skia } from "react-native-skia";
import {
  CartesianChart,
  useCandlestickPaths,
  type UseCandlestickPathsArgs,
} from "victory-native";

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

// OHLC bars: a high-low line, the open as a tick to the left and the close
// as a tick to the right. One path for rising days, one for falling days.
function OhlcBars(props: UseCandlestickPathsArgs) {
  const { geometry, candleWidth } = useCandlestickPaths(props);
  const tick = candleWidth / 2;
  const rising = Skia.PathBuilder.Make();
  const falling = Skia.PathBuilder.Make();

  for (const candle of geometry) {
    const builder = candle.status === "negative" ? falling : rising;
    builder.moveTo(candle.x, candle.highY).lineTo(candle.x, candle.lowY);
    builder
      .moveTo(candle.x - tick, candle.openY)
      .lineTo(candle.x, candle.openY);
    builder
      .moveTo(candle.x, candle.closeY)
      .lineTo(candle.x + tick, candle.closeY);
  }

  return (
    <>
      <Path
        path={rising.build()}
        style="stroke"
        strokeWidth={2}
        color="#24a148"
      />
      <Path
        path={falling.build()}
        style="stroke"
        strokeWidth={2}
        color="#ff453a"
      />
    </>
  );
}

/**
 * Daily stock price as OHLC bars
 *
 * Open, high, low and close for 24 trading days as OHLC bars. A vertical line
 * spans high to low, with ticks for open and close. Green is a rise and red is
 * a fall.
 */
export default function CandlestickPathsOhlc() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="day"
        yKeys={["open", "high", "low", "close"]}
        categoryLayout="band"
      >
        {({ points, chartBounds }) => (
          <OhlcBars
            openPoints={points.open}
            highPoints={points.high}
            lowPoints={points.low}
            closePoints={points.close}
            chartBounds={chartBounds}
          />
        )}
      </CartesianChart>
    </View>
  );
}
